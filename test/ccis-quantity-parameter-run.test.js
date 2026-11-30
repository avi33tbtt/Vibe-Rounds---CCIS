// Row 5.1a2: a supplied `quantity` parameter value is read and refused when wrong. Synthetic data only. Not for clinical use.
// The conversion factor below is a unit definition (hours to minutes), not a clinical value.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { prepareAnalytic } from '../ccis-exec.js';
import { runAnalytic } from '../ccis-bind.js';
import { canonicalize, checksumOf } from '../ccis-compile.js';
import { importEnvelope } from '../ccis-import.js';
import { planRun, executeRun } from '../ccis-run.js';

const T = '2026-03-02T12:00:00Z';
const RT = { limits: { maxSteps: 1000, maxDepth: 24, maxOutputBytes: 65536 } };
const P = { id: 'off', label: 'Offset', kind: 'quantity', units: ['Cel'], allowedRange: { min: 0, max: 100 }, enabledByDefault: false, suppliedBy: 'Local clinician (role, not yet named)' };
// temperature minus a supplied offset; output states include the disabled-parameter state
const mk = (param = P, extra = {}) => ({
  manifest: { id: 'x.q', name: 'q', publisher: { name: 'Synthetic' }, standard: { version: '0.2.0' }, status: 'draft', type: 'analytics-package', version: '0.1.0' },
  inputs: [{ key: 't', element: 'x.el', field: 'temp', type: 'quantity', units: ['Cel'], onMissing: 'needs-data' }],
  parameters: [param], operatorSet: { name: 'ccis-core-ops', version: '0.2.0' },
  computation: [{ output: 'd', expr: { op: 'sub', args: [{ ref: 'input', id: 't' }, { ref: 'parameter', id: 'off' }] } }],
  outputs: [{ id: 'd', kind: 'value', valueType: 'quantity', unit: 'Cel', states: ['needs-data', 'parameter-not-enabled'], carries: ['warnings', 'limitations', 'missingDataNotes'] }],
  executionProfile: { maxDepth: 24, maxOutputBytes: 65536, maxSteps: 1000 },
  limitations: { statement: 'Synthetic test.', items: [] },
  ...extra,
});
const prep = (a) => { const r = prepareAnalytic({ analytic: a, checksum: checksumOf(canonicalize(a).text), runtime: RT }); assert.equal(r.ok, true, JSON.stringify(r)); return r.prepared; };
const ctx = { contextForm: 'ccis-context/1', observations: [{ id: 'o1', concept: { id: 'x.el.temp' }, status: 'final', kind: 'quantity', value: 37, unit: 'Cel' }] };
const go = (a, supplied) => runAnalytic({ prepared: prep(a), context: ctx, supplied, evaluationTime: T });
const val = (amount, unit = 'Cel') => ({ off: { value: { amount, unit } } });
const refusal = (r) => [r.ok, r.refusal?.id];

test('not supplied: the parameter is disabled and the output says so, never a number', () => {
  const r = go(mk(), {});
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.results[0].state, 'parameter-not-enabled');
  assert.equal(r.results[0].value, undefined);
});

test('supplied in range: runs and gives the hand-calculated number (37 minus 2 is 35 Cel)', () => {
  const r = go(mk(), val(2));
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepEqual([r.results[0].value.amount, r.results[0].value.unit], [35, 'Cel']);
});

test('both range ends are accepted', () => {
  for (const n of [0, 100]) assert.equal(go(mk(), val(n)).ok, true, String(n));
});

test('just outside the range is refused B-008', () => {
  for (const n of [-0.001, 100.001]) assert.deepEqual(refusal(go(mk(), val(n))), [false, 'B-008'], String(n));
});

test('an unlisted unit is refused B-008, even when a conversion from it is declared', () => {
  const conv = { conversions: [{ id: 'f-to-c', version: '0.1.0', from: '[degF]', to: 'Cel', kind: 'linear', factor: 1 }] };
  assert.deepEqual(refusal(go(mk(), val(2, '[degF]'))), [false, 'B-008']);
  assert.deepEqual(refusal(go(mk(P, conv), val(2, '[degF]'))), [false, 'B-008']);
});

test('a string, NaN, a missing unit and a missing amount are refused B-008', () => {
  for (const bad of [{ value: { amount: '2', unit: 'Cel' } }, { value: { amount: NaN, unit: 'Cel' } }, { value: { amount: 2 } }, { value: { unit: 'Cel' } }, { value: 2 }]) {
    assert.deepEqual(refusal(go(mk(), { off: bad })), [false, 'B-008'], JSON.stringify(bad));
  }
});

test('a second listed unit needs a declared linear conversion into the first; without one it is refused', () => {
  const two = { ...P, units: ['min', 'h'], allowedRange: { min: 0, max: 1000 } };
  const base = (extra) => ({ ...mk(two, extra), computation: [{ output: 'd', expr: { op: 'add', args: [{ ref: 'parameter', id: 'off' }, { ref: 'parameter', id: 'off' }] } }], outputs: [{ id: 'd', kind: 'value', valueType: 'quantity', unit: 'h', states: ['needs-data', 'parameter-not-enabled'], carries: ['warnings', 'limitations', 'missingDataNotes'] }] });
  const conv = { conversions: [{ id: 'h-to-min', version: '0.1.0', from: 'h', to: 'min', kind: 'linear', factor: 60 }] };
  const ok = go(base(conv), val(2, 'h'));
  assert.equal(ok.ok, true, JSON.stringify(ok));
  assert.deepEqual([ok.results[0].value.amount, ok.results[0].value.unit], [4, 'h']);
  assert.deepEqual(refusal(go(base({}), val(2, 'h'))), [false, 'B-008']);
  assert.deepEqual(refusal(go(base(conv), val(17, 'h'))), [false, 'B-008']); // 1020 min is above 1000
});

// The run record: a quantity parameter declared by a package in a real planned run.
const fx = new URL('../ccis/fixtures/snake/', import.meta.url);
const ex = new URL('../ccis/examples/snake/', import.meta.url);
const read = (u) => JSON.parse(readFileSync(u, 'utf8'));
test('the run record entry carries value, units and suppliedBy', () => {
  const element = read(new URL('snake-envenomation.element.json', ex));
  const pathway = read(new URL('snake-documentation.pathway.json', ex));
  const packs = ['snake-interval.analytics.0.1.1.json', 'snake-completeness.analytics.0.1.1.json'].map((f) => read(new URL(f, ex)));
  packs[0].parameters.push({ ...P, id: 'extraQuantity' });
  const held = [element, pathway, ...packs];
  const index = read(new URL('index.json', fx));
  const c = index.cases[0];
  const env = read(new URL(`${c.class}/${c.case}.envelope.json`, fx));
  const want = read(new URL(`${c.class}/${c.case}.expected.json`, fx));
  const importResult = importEnvelope(env, { held });
  const runtime = { standardMajors: [0], engine: { version: '0.1.0' }, operatorSet: { name: 'ccis-core-ops', majors: [0] }, limits: RT.limits, understoodExtensions: [] };
  const planned = planRun({ pathway, analytics: packs.map((a) => ({ analytic: a, checksum: checksumOf(canonicalize(a).text) })), held, importResult, runtime });
  assert.equal(planned.ok, true, JSON.stringify(planned.refusal));
  const supplied = { ...(want.parameters === 'none' ? {} : want.parameters), extraQuantity: { value: { amount: 3, unit: 'Cel' } } };
  const r = executeRun({ plan: planned.plan, supplied, evaluationTime: want.evaluationTime });
  assert.equal(r.ok, true, JSON.stringify(r.refusal));
  const entry = JSON.stringify(r.record).match(/\{[^{}]*"id":"extraQuantity"[^{}]*\}/);
  assert.ok(entry, 'no record entry');
  const e = JSON.parse(entry[0]);
  assert.deepEqual([e.enabled, e.value, e.units, e.suppliedBy], [true, 3, 'Cel', P.suppliedBy]);
});
