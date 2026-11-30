// Row 5.2a: template 4, the monitoring-gap form, and the temperature recording-gap analytic. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analytics } from '../ccis-sdk-analytics.js';
import { prepareAnalytic } from '../ccis-exec.js';
import { runAnalytic } from '../ccis-bind.js';
import { compareRoutes, canonicalize, checksumOf } from '../ccis-compile.js';
import { validateArtefact } from '../ccis-validator.js';
import { gapAnalytic, temperatureRecordingGapSpec } from '../ccis-template-gap.js';

const eco = new URL('../ccis/examples/ecosystem/', import.meta.url);
const fileText = readFileSync(new URL('core.vitals-temperature-recording-gap.analytics.json', eco), 'utf8');
const doc = JSON.parse(fileText);
const element = JSON.parse(readFileSync(new URL('core.vitals.element.json', eco), 'utf8'));
const fx = JSON.parse(readFileSync(new URL('../ccis/fixtures/ecosystem/core-vitals-temperature-recording-gap/cases.json', import.meta.url), 'utf8'));
const PINNED = 'sha256:acbd9f2d464b6e46d44fd65b4c0ff2f447a82aaeba415e50c1cd0313e04c9db2';
const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v);
const prep = prepareAnalytic({ analytic: doc, checksum: checksumOf(canonicalize(doc).text), runtime: { limits: { maxSteps: 1000, maxDepth: 24, maxOutputBytes: 65536 } } });
assert.equal(prep.ok, true);
const obs = (r, i) => ({ id: `o${i}`, concept: { id: `core.vitals.${r.key}` }, status: r.status ?? 'final', effective: { value: r.effective, zone: 'stated' }, ...(r.state ? { state: r.state } : { kind: 'quantity', value: r.value, unit: r.unit }) });
const run = (c, records = c.records) => runAnalytic({ prepared: prep.prepared, context: { contextForm: 'ccis-context/1', observations: records.map(obs) }, supplied: c.supplied ?? {}, evaluationTime: fx.evaluationTime });
const shown = (r) => Object.fromEntries(r.results.map((x) => [x.outputId, x.value?.label ?? x.state]));
const ofClass = (...names) => fx.cases.filter((c) => names.includes(c.class));
const checkAll = (cases) => { assert.ok(cases.length > 0); for (const c of cases) { const r = run(c); assert.equal(r.ok, true, c.case); assert.deepEqual(shown(r), c.expect, c.case); } };
const refused = (fn) => assert.throws(fn, (e) => e.name === 'SdkError' && e.code === 'S-004');

test('5.2a: validates with the element known; every layer passes; only the unit-table warning remains', () => {
  const r = validateArtefact(doc, { known: [element] });
  for (const [layer, v] of Object.entries(r.layers)) assert.equal(v.outcome, 'passed', layer);
  assert.equal(r.diagnostics.every((d) => d.severity === 'warning' && d.ruleId === 'CCIS-V4-011'), true);
});

test('5.2a: the module output equals the file byte for byte; checksum pinned; the SDK route is identical', () => {
  const made = gapAnalytic(temperatureRecordingGapSpec(element));
  assert.equal(fileText, `${JSON.stringify(sorted(made), null, 2)}\n`);
  assert.equal(checksumOf(canonicalize(doc).text), PINNED);
  assert.equal(compareRoutes([{ name: 'json', input: fileText }, { name: 'code', input: analytics(JSON.parse(fileText)) }]).identical, true);
  assert.deepEqual(doc.manifest.references, [{ id: 'core.vitals', type: 'contextual-element', version: '0.1.0' }]);
});

test('5.2a: the gap ships disabled, in minutes, with no value, default or suggestion anywhere', () => {
  assert.equal(doc.parameters.length, 1);
  const [p] = doc.parameters;
  assert.equal(p.kind, 'duration');
  assert.equal(p.enabledByDefault, false);
  assert.deepEqual(p.units, ['min']);
  for (const k of ['value', 'default', 'suggested', 'amount']) assert.equal(k in p, false, k);
  assert.deepEqual(doc.outputs[0].labels, ['within-gap', 'gap-exceeded']);
  assert.equal(doc.manifest.status, 'draft');
});

test('5.2a: a numeric gap, default, suggestion or enabled-by-default flag in the spec is refused (S-004)', () => {
  const base = temperatureRecordingGapSpec(element);
  for (const k of ['value', 'default', 'suggested', 'suggestion', 'amount']) refused(() => gapAnalytic({ ...base, gap: { ...base.gap, [k]: 1440 } }));
  refused(() => gapAnalytic({ ...base, gap: { ...base.gap, enabledByDefault: true } }));
  refused(() => gapAnalytic({ ...base, gap: { ...base.gap, units: ['h'] } }));
  refused(() => gapAnalytic({ ...base, field: 'nope' }));
});

test('5.2a: normal and boundary cases give the hand-calculated labels; equal to the gap is within-gap', () => {
  checkAll(ofClass('normal', 'boundary'));
  assert.equal(ofClass('boundary').some((c) => c.expect.tempRecordingGap === 'within-gap'), true);
});

test('5.2a: missing, conflicting and out-of-scope records give indeterminate or conflict, never gap-exceeded or within-gap', () => {
  const unknown = ofClass('missing', 'out-of-scope', 'conflicting');
  checkAll(unknown);
  for (const c of unknown) assert.ok(['indeterminate', 'conflict'].includes(c.expect.tempRecordingGap), c.case);
});

test('5.2a: no gap supplied gives parameter-not-enabled whatever was recorded; a gap in another unit refuses the run', () => {
  checkAll(ofClass('disabled'));
  const [c] = ofClass('unit-refusal');
  const r = run(c);
  assert.equal(r.ok, false);
});

test('5.2a: two runs are byte-identical, also with the records in another order', () => {
  const c = ofClass('normal').find((x) => x.case === 'latest-by-time-not-order');
  const a = JSON.stringify(run(c));
  assert.equal(JSON.stringify(run(c)), a);
  assert.equal(JSON.stringify(run(c, [...c.records].reverse())), a);
});
