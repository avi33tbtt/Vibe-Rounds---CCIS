// Row 5.1b: template 1, the threshold form, and the temperature-against-a-limit analytic. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analytics } from '../ccis-sdk-analytics.js';
import { WHITELIST_OPS, prepareAnalytic } from '../ccis-exec.js';
import { runAnalytic } from '../ccis-bind.js';
import { compareRoutes, canonicalize, checksumOf } from '../ccis-compile.js';
import { validateArtefact } from '../ccis-validator.js';
import { thresholdAnalytic, temperatureVsLimitSpec } from '../ccis-template-threshold.js';

const eco = new URL('../ccis/examples/ecosystem/', import.meta.url);
const fileText = readFileSync(new URL('core.vitals-temperature-vs-limit.analytics.json', eco), 'utf8');
const doc = JSON.parse(fileText);
const element = JSON.parse(readFileSync(new URL('core.vitals.element.json', eco), 'utf8'));
const fx = JSON.parse(readFileSync(new URL('../ccis/fixtures/ecosystem/core-vitals-temperature-vs-limit/cases.json', import.meta.url), 'utf8'));
const PINNED = 'sha256:a098918cced59324b49fe9a633079c9a9f4352ce46e1fb64f2156c371cc07d0a';
const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v);
const walk = (v, fn) => { fn(v); if (Array.isArray(v)) v.forEach((x) => walk(x, fn)); else if (v && typeof v === 'object') Object.values(v).forEach((x) => walk(x, fn)); };
const prep = prepareAnalytic({ analytic: doc, checksum: checksumOf(canonicalize(doc).text), runtime: { limits: { maxSteps: 1000, maxDepth: 24, maxOutputBytes: 65536 } } });
assert.equal(prep.ok, true);
const obs = (r, i) => ({ id: `o${i}`, concept: { id: `core.vitals.${r.key}` }, status: r.status ?? 'final', effective: { value: r.effective, zone: 'stated' }, ...(r.state ? { state: r.state } : { kind: 'quantity', value: r.value, unit: r.unit }) });
const run = (c) => runAnalytic({ prepared: prep.prepared, context: { contextForm: 'ccis-context/1', observations: (c.records ?? []).map(obs) }, supplied: c.supplied ?? {}, evaluationTime: fx.evaluationTime });
const shown = (r) => Object.fromEntries(r.results.map((x) => [x.outputId, x.value?.label ?? x.state]));
const ofClass = (...names) => fx.cases.filter((c) => names.includes(c.class));
const checkAll = (cases) => { assert.ok(cases.length > 0); for (const c of cases) { const r = run(c); assert.equal(r.ok, true, c.case); assert.deepEqual(shown(r), c.expect, c.case); } };
const refused = (fn) => assert.throws(fn, (e) => e.name === 'SdkError' && e.code === 'S-004');

test('5.1b: validates with the element known; every layer passes; only the unit-table warning remains', () => {
  const r = validateArtefact(doc, { known: [element] });
  for (const [layer, v] of Object.entries(r.layers)) assert.equal(v.outcome, 'passed', layer);
  assert.deepEqual([...new Set(r.diagnostics.map((d) => d.ruleId))], ['CCIS-V4-011']);
  assert.equal(r.diagnostics.every((d) => d.severity === 'warning'), true);
});

test('5.1b: the module output equals the file byte for byte; the checksum is pinned; the SDK route is identical', () => {
  const made = thresholdAnalytic(temperatureVsLimitSpec(element));
  assert.equal(fileText, `${JSON.stringify(sorted(made), null, 2)}\n`);
  assert.equal(checksumOf(canonicalize(doc).text), PINNED);
  assert.equal(compareRoutes([{ name: 'json', input: fileText }, { name: 'code', input: analytics(JSON.parse(fileText)) }]).identical, true);
});

test('5.1b: exact element pin; the input is the element quantity field and picks the latest record', () => {
  assert.deepEqual(doc.manifest.references, [{ id: 'core.vitals', type: 'contextual-element', version: '0.1.0' }]);
  const f = element.fields.find((x) => x.key === 'temp');
  assert.deepEqual(doc.inputs.map((i) => [i.key, i.field, i.type, i.units, i.pick]), [['temp', 'temp', f.type, f.units, 'latest']]);
  assert.deepEqual([doc.manifest.id, doc.manifest.standard.version, doc.operatorSet.version, doc.manifest.status], ['core.vitals-temperature-vs-limit', '0.2.0', '0.2.0', 'draft']);
});

test('5.1b: the limit is disabled with no value, default or suggestion; the tree has no number; only whitelisted operators; the one conversion is degF to Cel', () => {
  assert.equal(doc.parameters.length, 1);
  const [p] = doc.parameters;
  assert.deepEqual([p.id, p.kind, p.enabledByDefault, p.units], ['limit', 'quantity', false, ['Cel', '[degF]']]);
  for (const k of ['value', 'default', 'suggested', 'suggestion', 'amount']) assert.equal(k in p, false, k);
  const ops = new Set();
  walk(doc.computation, (v) => { if (typeof v === 'number') assert.fail('number in tree'); if (v && typeof v === 'object' && 'op' in v) ops.add(v.op); });
  assert.ok([...ops].every((o) => WHITELIST_OPS.includes(o)));
  assert.deepEqual(doc.conversions.map((c) => [c.id, c.kind, c.from, c.to]), [['degfToCel', 'linear', '[degF]', 'Cel']]);
  assert.ok(ops.has('convert'));
});

test('5.1b: normal and boundary classes: below, above, latest of two, equal is at-or-above, 29.9 is below, the lowest limit is accepted', () => {
  checkAll(ofClass('normal', 'boundary'));
  assert.deepEqual([...new Set(ofClass('normal').map((c) => c.case))].length, 4);
  assert.equal(ofClass('boundary').length, 3);
});

test('5.1b: missing, conflicting, out-of-scope and unit-conversion classes: never below-limit when unknown; a degF limit is converted (86 degF is exactly 30 Cel; 32 and 212 are the range ends)', () => {
  checkAll(ofClass('missing', 'conflicting', 'out-of-scope', 'unit-conversion'));
  assert.equal(ofClass('unit-conversion').length, 5);
  const states = new Set(ofClass('missing', 'conflicting', 'out-of-scope').map((c) => c.expect.tempVsLimit));
  assert.deepEqual([...states].sort(), ['indeterminate', 'parameter-not-enabled']);
  assert.deepEqual([...new Set(fx.cases.map((c) => c.class))].sort(), ['boundary', 'conflicting', 'missing', 'normal', 'out-of-scope', 'unit-conversion']);
});

test('5.1b: an undeclared unit and an out-of-range or unlisted-unit limit refuse the whole run; the module refuses a value, a default, a suggestion, an enabled limit, a field that is not a quantity and a mismatched conversion', () => {
  const u = run(fx.undeclaredUnit);
  assert.deepEqual([u.ok, u.refusal.id], [false, fx.undeclaredUnit.refusal]);
  for (const c of fx.suppliedRefusals) { const r = run({ records: [], supplied: c.supplied }); assert.deepEqual([r.ok, r.refusal.id], [false, c.refusal], c.case); }
  const base = temperatureVsLimitSpec(element);
  for (const extra of [{ value: 1 }, { default: 1 }, { suggested: 1 }, { suggestion: 1 }, { amount: 1 }, { enabledByDefault: true }]) refused(() => thresholdAnalytic({ ...base, limit: { ...base.limit, ...extra } }));
  refused(() => thresholdAnalytic({ ...base, field: 'hr' }));
  const cv = base.conversion;
  for (const bad of [{ ...base, conversion: undefined }, { ...base, conversion: { ...cv, to: '[degF]', from: 'Cel' } }, { ...base, conversion: { ...cv, from: 'K' } }, { ...base, conversion: { ...cv, to: 'K' } }, { ...base, limit: { ...base.limit, units: ['Cel'] } }, { ...base, limit: { ...base.limit, units: ['[degF]', 'Cel'] } }]) refused(() => thresholdAnalytic(bad));
  refused(() => thresholdAnalytic({ ...base, field: 'nothere' }));
});

test('5.1b: the run is byte-identical twice; text is plain and carries the prohibitions; no evidence is claimed', () => {
  const c = fx.cases[0];
  assert.equal(JSON.stringify(run(c)), JSON.stringify(run(c)));
  walk(doc, (v) => { if (typeof v === 'string') assert.doesNotMatch(v, /[<>]|https?:/); });
  assert.match(doc.interpretation.prohibited.join(' '), /normal, abnormal, fever or a diagnosis/);
  assert.match(doc.interpretation.prohibited.join(' '), /recommendation, alert or order/);
  assert.match(doc.limitations.items.join(' '), /whole run refuse/);
  assert.deepEqual(doc.evidence.sources, []);
});
