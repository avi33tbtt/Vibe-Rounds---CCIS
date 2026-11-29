// Row E7: the glycaemic documentation-completeness analytic. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analytics } from '../ccis-sdk-analytics.js';
import { WHITELIST_OPS, prepareAnalytic, evaluateOutput } from '../ccis-exec.js';
import { runAnalytic } from '../ccis-bind.js';
import { compareRoutes, canonicalize, checksumOf } from '../ccis-compile.js';
import { validateArtefact } from '../ccis-validator.js';

const eco = new URL('../ccis/examples/ecosystem/', import.meta.url);
const fileText = readFileSync(new URL('dm.glycaemic-documentation-completeness.analytics.json', eco), 'utf8');
const doc = JSON.parse(fileText);
const element = JSON.parse(readFileSync(new URL('dm.glycaemic-monitoring.element.json', eco), 'utf8'));
const fx = JSON.parse(readFileSync(new URL('../ccis/fixtures/ecosystem/dm-glycaemic-completeness/cases.json', import.meta.url), 'utf8'));
const PINNED = 'sha256:979191ffb560b3d990cb79f9a2eea05b4ecff7cdc51d03319980ae07b78f3f03';
const T = '2026-03-02T12:00:00Z';
const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v);
const walk = (v, fn, path = '') => { fn(v, path); if (Array.isArray(v)) v.forEach((x, i) => walk(x, fn, `${path}/${i}`)); else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, fn, `${path}/${k}`); };
const prep = prepareAnalytic({ analytic: doc, checksum: checksumOf(canonicalize(doc).text), runtime: { limits: { maxSteps: 1000, maxDepth: 24, maxOutputBytes: 65536 } } });
assert.equal(prep.ok, true);
const context = (records) => ({ contextForm: 'ccis-context/1', observations: records.map((r, i) => ({ id: `o${i}`, concept: { id: `dm.glycaemic-monitoring.${r.key}` }, status: r.status ?? 'final', ...(r.state ? { state: r.state } : { kind: 'quantity', value: r.value, unit: r.unit }) })) });
const run = (records) => runAnalytic({ prepared: prep.prepared, context: context(records), supplied: {}, evaluationTime: T });

test('E7: validates with the element known; every layer passes and nothing worse than a unit warning', () => {
  const r = validateArtefact(doc, { known: [element] });
  assert.deepEqual(r.diagnostics.filter((d) => d.severity !== 'warning' || d.ruleId !== 'CCIS-V4-011'), []);
  for (const [layer, v] of Object.entries(r.layers)) assert.equal(v.outcome, 'passed', layer);
});

test('E7: canonical bytes are stable, the checksum is pinned and the SDK route is identical', () => {
  assert.equal(checksumOf(canonicalize(doc).text), PINNED);
  assert.equal(compareRoutes([{ name: 'json', input: fileText }, { name: 'code', input: analytics(JSON.parse(fileText)) }]).identical, true);
  assert.equal(fileText, `${JSON.stringify(sorted(analytics(JSON.parse(fileText))), null, 2)}\n`);
});

test('E7: exact element pin and one input per glycaemic field, matching the element', () => {
  assert.deepEqual(doc.manifest.references, [{ id: 'dm.glycaemic-monitoring', type: 'contextual-element', version: '0.1.0' }]);
  assert.deepEqual(doc.inputs.map((i) => [i.key, i.field, i.type, i.units]), element.fields.map((f) => [f.key, f.key, f.type, f.units]));
  assert.deepEqual([doc.manifest.id, doc.manifest.standard.version, doc.operatorSet.version, doc.manifest.status], ['dm.glycaemic-documentation-completeness', '0.2.0', '0.2.0', 'draft']);
});

test('E7: no parameter, no conversion, no number in the tree and only whitelisted operators', () => {
  assert.deepEqual([doc.parameters, doc.conversions], [[], undefined]);
  const ops = new Set();
  walk(doc.computation, (v) => { if (typeof v === 'number') assert.fail('number in tree'); if (v && typeof v === 'object' && 'op' in v) ops.add(v.op); });
  assert.ok([...ops].every((o) => WHITELIST_OPS.includes(o)));
});

test('E7: records through the binder give the hand-calculated count', () => {
  for (const c of fx.viaContext) {
    const r = run(c.records);
    assert.equal(r.ok, true, c.case);
    assert.deepEqual(r.results[0].value, { amount: c.expectedCount, unit: '1' }, c.case);
  }
});

test('E7: supplied input states give the hand-calculated count', () => {
  for (const c of fx.viaSupplied) {
    const inputs = Object.fromEntries(Object.entries(c.states).map(([k, s]) => [k, s === 'present' ? { state: s, value: { t: 'number', v: 1, unit: doc.inputs.find((i) => i.key === k).units[0] } } : { state: s }]));
    const ev = evaluateOutput({ prepared: prep.prepared, outputId: 'documentedCount', inputs, parameters: {} });
    assert.equal(ev.ok, true, c.case);
    assert.equal(ev.value.v, c.expectedCount, c.case);
  }
});

test('E7: a unit the element does not declare refuses the whole run (B-004), never a zero count', () => {
  const r = run(fx.undeclaredUnit.records);
  assert.deepEqual([r.ok, r.refusal.id], [false, fx.undeclaredUnit.refusal]);
  assert.match(doc.limitations.items.join(' '), /whole run refuse/);
});

test('E7: text is plain and says the count is not about quality of care or a recommendation', () => {
  walk(doc, (v) => { if (typeof v === 'string') assert.doesNotMatch(v, /[<>]|https?:/); });
  assert.match(doc.interpretation.prohibited.join(' '), /quality or timeliness of care/);
  assert.match(doc.interpretation.prohibited.join(' '), /recommendation, alert or order/);
  assert.deepEqual(doc.evidence.sources, []);
});
