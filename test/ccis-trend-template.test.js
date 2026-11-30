// Row 5.1c3: template 2, the trend form, and the temperature-direction analytic. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analytics } from '../ccis-sdk-analytics.js';
import { prepareAnalytic } from '../ccis-exec.js';
import { runAnalytic } from '../ccis-bind.js';
import { compareRoutes, canonicalize, checksumOf } from '../ccis-compile.js';
import { validateArtefact } from '../ccis-validator.js';
import { trendAnalytic, temperatureDirectionSpec } from '../ccis-template-trend.js';

const eco = new URL('../ccis/examples/ecosystem/', import.meta.url);
const fileText = readFileSync(new URL('core.vitals-temperature-direction.analytics.json', eco), 'utf8');
const doc = JSON.parse(fileText);
const element = JSON.parse(readFileSync(new URL('core.vitals.element.json', eco), 'utf8'));
const fx = JSON.parse(readFileSync(new URL('../ccis/fixtures/ecosystem/core-vitals-temperature-direction/cases.json', import.meta.url), 'utf8'));
const PINNED = 'sha256:a2eff1c53a55ca008cc357abaff384bef3330ca3ce64cdae846e7b61d8db38a3';
const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v);
const prep = prepareAnalytic({ analytic: doc, checksum: checksumOf(canonicalize(doc).text), runtime: { limits: { maxSteps: 1000, maxDepth: 24, maxOutputBytes: 65536 } } });
assert.equal(prep.ok, true);
const obs = (r, i) => ({ id: `o${i}`, concept: { id: `core.vitals.${r.key}` }, status: r.status ?? 'final', effective: { value: r.effective, zone: 'stated' }, ...(r.state ? { state: r.state } : { kind: 'quantity', value: r.value, unit: r.unit }) });
const run = (c) => runAnalytic({ prepared: prep.prepared, context: { contextForm: 'ccis-context/1', observations: (c.records ?? []).map(obs) }, supplied: c.supplied ?? {}, evaluationTime: fx.evaluationTime });
const shown = (r) => Object.fromEntries(r.results.map((x) => [x.outputId, x.value?.label ?? x.state]));
const ofClass = (...names) => fx.cases.filter((c) => names.includes(c.class));
const checkAll = (cases) => { assert.ok(cases.length > 0); for (const c of cases) { const r = run(c); assert.equal(r.ok, true, c.case); assert.deepEqual(shown(r), c.expect, c.case); } };
const refused = (fn) => assert.throws(fn, (e) => e.name === 'SdkError' && e.code === 'S-004');

test('5.1c3: validates with the element known; every layer passes; only the unit-table warning remains', () => {
  const r = validateArtefact(doc, { known: [element] });
  for (const [layer, v] of Object.entries(r.layers)) assert.equal(v.outcome, 'passed', layer);
  assert.deepEqual([...new Set(r.diagnostics.map((d) => d.ruleId))], ['CCIS-V4-011']);
  assert.equal(r.diagnostics.every((d) => d.severity === 'warning'), true);
});

test('5.1c3: the module output equals the file byte for byte; the checksum is pinned; the SDK route is identical', () => {
  const made = trendAnalytic(temperatureDirectionSpec(element));
  assert.equal(fileText, `${JSON.stringify(sorted(made), null, 2)}\n`);
  assert.equal(checksumOf(canonicalize(doc).text), PINNED);
  assert.equal(compareRoutes([{ name: 'json', input: fileText }, { name: 'code', input: analytics(JSON.parse(fileText)) }]).identical, true);
});

test('5.1c3: exact element pin; two inputs of one field, latest and previous; no parameter, no conversion, one output with three labels', () => {
  assert.deepEqual(doc.manifest.references, [{ id: 'core.vitals', type: 'contextual-element', version: '0.1.0' }]);
  const f = element.fields.find((x) => x.key === 'temp');
  assert.deepEqual(doc.inputs.map((i) => [i.key, i.field, i.type, i.units, i.pick, i.onMissing]), [['latest', 'temp', f.type, f.units, 'latest', 'indeterminate'], ['previous', 'temp', f.type, f.units, 'previous', 'indeterminate']]);
  assert.deepEqual([doc.parameters, doc.conversions], [[], []]);
  assert.deepEqual(doc.outputs.map((o) => [o.id, o.kind, o.labels]), [['tempDirection', 'classification', ['rose', 'unchanged', 'fell']]]);
  assert.equal(doc.manifest.status, 'draft');
});

test('5.1c3: normal class: the latest is compared with the previous record, not the oldest (hand-calculated)', () => {
  checkAll(ofClass('normal'));
  assert.deepEqual(ofClass('normal').map((c) => c.expect.tempDirection), ['rose', 'fell', 'rose', 'fell']);
});

test('5.1c3: boundary class: exactly equal is unchanged; a tiny difference is not (no tolerance)', () => {
  checkAll(ofClass('boundary'));
  assert.deepEqual(ofClass('boundary').map((c) => c.expect.tempDirection), ['unchanged', 'rose']);
});

test('5.1c3: missing, conflicting and out-of-scope classes: never unchanged when unknown', () => {
  checkAll(ofClass('missing', 'conflicting', 'out-of-scope'));
  for (const c of ofClass('missing', 'conflicting', 'out-of-scope')) assert.equal(c.expect.tempDirection, 'indeterminate', c.case);
  assert.deepEqual([...new Set(fx.cases.map((c) => c.class))].sort(), ['boundary', 'conflicting', 'missing', 'normal', 'out-of-scope']);
});

test('5.1c3: a record in an undeclared unit refuses the whole run; the module refuses a limit, tolerance, default, suggestion, parameter and a field that is not a quantity', () => {
  const u = run(fx.undeclaredUnit);
  assert.deepEqual([u.ok, u.refusal.id], [false, fx.undeclaredUnit.refusal]);
  const base = temperatureDirectionSpec(element);
  for (const extra of [{ limit: { id: 'x' } }, { tolerance: 0.1 }, { threshold: 1 }, { band: [1, 2] }, { default: 1 }, { suggestion: 1 }, { parameters: [] }]) refused(() => trendAnalytic({ ...base, ...extra }));
  refused(() => trendAnalytic({ ...base, field: 'hr' }));
  refused(() => trendAnalytic({ ...base, field: 'nothere' }));
  assert.match(doc.limitations.items.join(' '), /whole run refuse/);
  assert.match(doc.interpretation.prohibited.join(' '), /improvement, deterioration, normal/);
});

test('5.1c3: two runs are byte-identical, and the same with the records listed in another order', () => {
  for (const c of fx.cases) {
    const a = JSON.stringify(run(c));
    assert.equal(a, JSON.stringify(run(c)), c.case);
    assert.equal(a, JSON.stringify(run({ ...c, records: [...c.records].reverse() })), `${c.case} reversed`);
  }
});
