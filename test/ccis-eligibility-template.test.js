// Row 5.2b: template 5, the documentation-eligibility form, and the vitals eligibility analytic. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analytics } from '../ccis-sdk-analytics.js';
import { prepareAnalytic } from '../ccis-exec.js';
import { runAnalytic } from '../ccis-bind.js';
import { compareRoutes, canonicalize, checksumOf } from '../ccis-compile.js';
import { validateArtefact } from '../ccis-validator.js';
import { eligibilityAnalytic, vitalsEligibilitySpec } from '../ccis-template-eligibility.js';

const eco = new URL('../ccis/examples/ecosystem/', import.meta.url);
const fileText = readFileSync(new URL('core.vitals-documentation-eligibility.analytics.json', eco), 'utf8');
const doc = JSON.parse(fileText);
const element = JSON.parse(readFileSync(new URL('core.vitals.element.json', eco), 'utf8'));
const fx = JSON.parse(readFileSync(new URL('../ccis/fixtures/ecosystem/core-vitals-documentation-eligibility/cases.json', import.meta.url), 'utf8'));
const PINNED = 'sha256:1c13e59b4e2c33427db79ca954698f432d8b6cad5be66d7e7dbf987652038d73';
const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v);
const prep = prepareAnalytic({ analytic: doc, checksum: checksumOf(canonicalize(doc).text), runtime: { limits: { maxSteps: 1000, maxDepth: 24, maxOutputBytes: 65536 } } });
assert.equal(prep.ok, true);
const kindOf = (key) => element.fields.find((f) => f.key === key).type;
const obs = (r, i) => ({ id: `o${i}`, concept: { id: `core.vitals.${r.key}` }, status: 'final', effective: { value: r.effective, zone: 'stated' }, ...(r.state ? { state: r.state } : { kind: kindOf(r.key), value: r.value, unit: r.unit }) });
const run = (c, records = c.records) => runAnalytic({ prepared: prep.prepared, context: { contextForm: 'ccis-context/1', observations: records.map(obs) }, supplied: {}, evaluationTime: fx.evaluationTime });
const shown = (r) => Object.fromEntries(r.results.map((x) => [x.outputId, x.value?.label ?? x.state]));
const ofClass = (...names) => fx.cases.filter((c) => names.includes(c.class));
const checkAll = (cases) => { assert.ok(cases.length > 0); for (const c of cases) { const r = run(c); assert.equal(r.ok, true, c.case); assert.deepEqual(shown(r), c.expect, c.case); } };
const refused = (fn) => assert.throws(fn, (e) => e.name === 'SdkError' && e.code === 'S-004');

test('5.2b: validates with the element known; every layer passes; only the unit-table warning remains', () => {
  const r = validateArtefact(doc, { known: [element] });
  for (const [layer, v] of Object.entries(r.layers)) assert.equal(v.outcome, 'passed', layer);
  assert.equal(r.diagnostics.every((d) => d.severity === 'warning' && d.ruleId === 'CCIS-V4-011'), true);
});

test('5.2b: the module output equals the file byte for byte; checksum pinned; the SDK route is identical', () => {
  const made = eligibilityAnalytic(vitalsEligibilitySpec(element));
  assert.equal(fileText, `${JSON.stringify(sorted(made), null, 2)}\n`);
  assert.equal(checksumOf(canonicalize(doc).text), PINNED);
  assert.equal(compareRoutes([{ name: 'json', input: fileText }, { name: 'code', input: analytics(JSON.parse(fileText)) }]).identical, true);
  assert.deepEqual(doc.manifest.references, [{ id: 'core.vitals', type: 'contextual-element', version: '0.1.0' }]);
});

test('5.2b: no parameter, no value, no default anywhere; draft; one classification with two labels', () => {
  assert.deepEqual(doc.parameters, []);
  assert.deepEqual(doc.inputs.map((i) => i.key), ['temp', 'hr', 'rr', 'spo2']);
  assert.equal(doc.inputs.every((i) => i.pick === 'latest' && i.onMissing === 'indeterminate'), true);
  assert.deepEqual(doc.outputs[0].labels, ['eligible', 'not-eligible']);
  assert.deepEqual(doc.outputs[0].states, ['indeterminate']);
  assert.equal(doc.manifest.status, 'draft');
});

test('5.2b: a numeric value, limit, parameter, wrong field count or undeclared field in the spec is refused (S-004)', () => {
  const base = vitalsEligibilitySpec(element);
  for (const k of ['value', 'limit', 'threshold', 'band', 'default', 'suggested', 'suggestion', 'amount', 'parameter', 'parameters']) refused(() => eligibilityAnalytic({ ...base, [k]: 1 }));
  refused(() => eligibilityAnalytic({ ...base, fields: ['temp'] }));
  refused(() => eligibilityAnalytic({ ...base, fields: ['temp', 'hr', 'rr', 'spo2', 'bpSys'] }));
  refused(() => eligibilityAnalytic({ ...base, fields: ['temp', 'temp'] }));
  refused(() => eligibilityAnalytic({ ...base, fields: ['temp', 'nope'] }));
});

test('5.2b: normal cases (all four documented) are eligible, whatever the record order', () => {
  checkAll(ofClass('normal'));
  const c = ofClass('normal').find((x) => x.case === 'latest-by-time-not-order');
  assert.deepEqual(shown(run(c, [...c.records].reverse())), c.expect);
});

test('5.2b: missing, conflicting and boundary cases give indeterminate, never eligible or not-eligible', () => {
  const unknown = ofClass('missing', 'conflicting', 'boundary');
  checkAll(unknown);
  for (const c of unknown) assert.equal(c.expect.vitalsEligibility, 'indeterminate', c.case);
});

test('5.2b: not-eligible only from a stated not-applicable with no unknown field; unknown outranks it', () => {
  checkAll(ofClass('out-of-scope'));
  const labels = ofClass('out-of-scope').map((c) => c.expect.vitalsEligibility);
  assert.equal(labels.includes('not-eligible') && labels.includes('indeterminate'), true);
});

test('5.2b: a record in a unit the element does not declare refuses the run; two runs are byte-identical', () => {
  const [c] = ofClass('unit-refusal');
  assert.equal(run(c).ok, false);
  const ok = ofClass('normal')[0];
  assert.equal(JSON.stringify(run(ok)), JSON.stringify(run(ok)));
  assert.equal(JSON.stringify(run(ok, [...ok.records].reverse())), JSON.stringify(run(ok)));
});
