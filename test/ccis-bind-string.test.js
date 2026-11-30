// Row 4.5g.0b: the binder reads string inputs as text; the diabetes and CKD demo runs through the real runner. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { prepareAnalytic } from '../ccis-exec.js';
import { runAnalytic } from '../ccis-bind.js';
import { canonicalize, checksumOf } from '../ccis-compile.js';
import { importEnvelope } from '../ccis-import.js';
import { heldFromMarket } from '../ccis-app-import-report.js';
import { runForPage } from '../ccis-app-run.js';

const T = '2026-03-02T12:00:00Z';
const mk = (inputType) => ({
  manifest: { id: 'x.str', name: 'n', publisher: { name: 'Synthetic' }, standard: { version: '0.2.0' }, status: 'draft', type: 'analytics-package', version: '0.1.0' },
  inputs: [{ key: 'v', element: 'x.el', field: 'val', type: inputType, onMissing: 'indeterminate' }],
  parameters: [], operatorSet: { name: 'ccis-core-ops', version: '0.2.0' },
  computation: [{ output: 'n', expr: { op: 'count', args: [{ op: 'is-present', args: [{ ref: 'input', id: 'v' }] }] } }],
  outputs: [{ id: 'n', kind: 'value', valueType: 'integer', unit: '1', states: ['indeterminate'], carries: ['warnings', 'limitations', 'missingDataNotes'] }],
  executionProfile: { maxDepth: 24, maxOutputBytes: 65536, maxSteps: 1000 },
  limitations: { statement: 'Synthetic test.', items: [] },
});
const prep = (a) => { const r = prepareAnalytic({ analytic: a, checksum: checksumOf(canonicalize(a).text), runtime: { limits: { maxSteps: 1000, maxDepth: 24, maxOutputBytes: 65536 } } }); assert.equal(r.ok, true, JSON.stringify(r).slice(0, 200)); return r.prepared; };
const bind = (t, o) => runAnalytic({ prepared: prep(mk(t)), context: { contextForm: 'ccis-context/1', observations: [{ id: 'o1', concept: { id: 'x.el.val' }, status: 'final', ...o }] }, supplied: {}, evaluationTime: T });
const refusal = (r) => [r.ok, r.refusal?.id];

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const mkt = (dir) => { const idx = JSON.parse(read(`${dir}/index.json`)); return { index: idx, files: Object.fromEntries(idx.entries.map((e) => [e.path, read(`${dir}/${e.path}`)])) }; };
const DC = mkt('market-diabetes-ckd');
const names = JSON.parse(read('ccis/fixtures/diabetes-ckd/index.json')).cases.map((c) => c.case);
const num = (x) => (typeof x === 'number' ? Math.round(x * 1e9) / 1e9 : x); // 90.07999999999998 equals 90.08, as the fixture oracle reads it
// A state-only result is compared by id and state: the runner words an indeterminate numeric output as kind value, the fixture as classification.
const shape = (r) => {
  const v = r.value ?? r.state ?? r.reason ?? null;
  if (v === null || typeof v === 'string') return { id: r.outputId, v };
  return { id: r.outputId, kind: r.kind, v: { ...v, ...(v.amount !== undefined ? { amount: num(v.amount) } : {}) } };
};
function runDc(name) {
  const env = JSON.parse(read(`ccis/fixtures/diabetes-ckd/${name}.envelope.json`));
  env.applied.pathways = [{ id: 'diabetes-ckd.documentation-path', type: 'pathway', version: '0.1.0' }]; // fixtures list no pathway (D-309)
  const exp = JSON.parse(read(`ccis/fixtures/diabetes-ckd/${name}.expected.json`));
  const r = runForPage({ market: DC, pathwayKey: 'diabetes-ckd.documentation-path@0.1.0', importResult: importEnvelope(env, { held: heldFromMarket(DC) }), supplied: {}, evaluationTime: exp.evaluationTime, runNeedsData: true });
  return { r, exp, env };
}

test('(1) a string input binds to a present text value; a wrong kind or a non-string value is B-004', () => {
  const ok = bind('string', { kind: 'string', value: 'synthetic statement' });
  assert.deepEqual([ok.ok, ok.results[0].value.amount], [true, 1]);
  assert.deepEqual(refusal(bind('string', { kind: 'quantity', value: 1, unit: 'x' })), [false, 'B-004']);
  assert.deepEqual(refusal(bind('string', { kind: 'string', value: 5 })), [false, 'B-004']);
});

test('(2) an explicit state on a string input passes through and is not counted present', () => {
  const r = bind('string', { state: 'not-collected' });
  assert.equal(r.ok, true);
  assert.notEqual(r.results[0].value?.amount, 1);
});

test('(3) boolean and date inputs are still B-005', () => {
  for (const t of ['boolean', 'date']) assert.deepEqual(refusal(bind(t, { kind: t, value: 'x' })), [false, 'B-005'], t);
});

test('(4) through the real runner, every diabetes and CKD fixture gives its expected results', () => {
  for (const name of names) {
    const { r, exp, env } = runDc(name);
    // A context that does not apply both elements is refused by the compatibility gate before any run (D-312); the oracle's indeterminate result is the raw executor's.
    if (env.applied.elements.length < 2) { assert.equal(r.ok, false, name); continue; }
    assert.equal(r.ok, true, name);
    assert.equal(r.record.status, 'completed', `${name} ${JSON.stringify(r.record.failure)}`);
    // A refused conversion (X-010) is oracle-listed under `refusals`; the runner reports that output as indeterminate with no number (D-312).
    const want = [...exp.results.map(shape), ...(exp.refusals ?? []).map((x) => ({ id: x.outputId, v: 'indeterminate' }))];
    const byId = (a, b) => (a.id < b.id ? -1 : 1);
    assert.deepEqual(r.record.results.map(shape).sort(byId), want.sort(byId), name);
  }
});

test('(5) the free text of a statement never appears in the results', () => {
  const { r, env } = runDc('normal-01-targets');
  const text = env.observations.find((o) => o.kind === 'string').value;
  assert.ok(text.length > 5);
  assert.ok(!JSON.stringify(r.record.results).includes(text));
});

test('(6) the snake market still runs to its expected results', () => {
  const idx = JSON.parse(read('market/index.json'));
  const market = { index: idx, files: Object.fromEntries(idx.entries.map((e) => [e.path, read(`market/${e.path}`)])) };
  const env = JSON.parse(read('ccis/fixtures/snake/normal/normal-01-all-enabled.envelope.json'));
  const r = runForPage({ market, pathwayKey: 'snake.documentation-path@0.1.0', importResult: importEnvelope(env, { held: heldFromMarket(market) }), supplied: {}, evaluationTime: '2026-11-24T12:00:00Z', runNeedsData: true });
  assert.equal(r.ok, true);
  assert.equal(r.record.status, 'completed');
  assert.ok(r.record.results.length > 0);
});
