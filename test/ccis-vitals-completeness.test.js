// Row E5: the vitals documentation-completeness analytic. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analytics } from '../ccis-sdk-analytics.js';
import { WHITELIST_OPS, prepareAnalytic, evaluateOutput } from '../ccis-exec.js';
import { runAnalytic } from '../ccis-bind.js';
import { compareRoutes, canonicalize, checksumOf } from '../ccis-compile.js';
import { validateArtefact } from '../ccis-validator.js';

const eco = new URL('../ccis/examples/ecosystem/', import.meta.url);
const fileText = readFileSync(new URL('core.vitals-documentation-completeness.analytics.json', eco), 'utf8');
const doc = JSON.parse(fileText);
const element = JSON.parse(readFileSync(new URL('core.vitals.element.json', eco), 'utf8'));
const fx = JSON.parse(readFileSync(new URL('../ccis/fixtures/ecosystem/vitals-completeness/cases.json', import.meta.url), 'utf8'));
const PINNED = 'sha256:ac56157dc2a73aa04a58d74354f66a8110a51d094a764ff66f315dc46d02bd34';
const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v);
const walk = (v, fn, path = '') => { fn(v, path); if (Array.isArray(v)) v.forEach((x, i) => walk(x, fn, `${path}/${i}`)); else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, fn, `${path}/${k}`); };
const prep = prepareAnalytic({ analytic: doc, checksum: checksumOf(canonicalize(doc).text), runtime: { limits: { maxSteps: 1000, maxDepth: 24, maxOutputBytes: 65536 } } });
assert.equal(prep.ok, true);
const KEBAB = (k) => k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
const context = (records) => ({ contextForm: 'ccis-context/1', observations: records.map((r, i) => ({ id: `o${i}`, concept: { id: `core.vitals.${KEBAB(r.key)}` }, status: r.status ?? 'final', ...(r.state ? { state: r.state } : { kind: 'integer', value: r.value }) })) });

test('E5: validates with core.vitals known; every layer passes and nothing worse than a unit warning', () => {
  const r = validateArtefact(doc, { known: [element] });
  assert.deepEqual(r.diagnostics.filter((d) => d.severity !== 'warning' || d.ruleId !== 'CCIS-V4-011'), []);
  for (const [layer, v] of Object.entries(r.layers)) assert.equal(v.outcome, 'passed', layer);
});

test('E5: canonical bytes are stable, the checksum is pinned and the SDK route is identical', () => {
  const a = canonicalize(doc);
  assert.equal(checksumOf(a.text), PINNED);
  assert.equal(compareRoutes([{ name: 'json', input: fileText }, { name: 'code', input: analytics(JSON.parse(fileText)) }]).identical, true);
  assert.equal(fileText, `${JSON.stringify(sorted(analytics(JSON.parse(fileText))), null, 2)}\n`);
});

test('E5: exact element pin and one input per vitals field, matching the element by key', () => {
  assert.deepEqual(doc.manifest.references, [{ id: 'core.vitals', type: 'contextual-element', version: '0.1.0' }]);
  assert.deepEqual(doc.inputs.map((i) => [i.key, i.field, i.type]), element.fields.map((f) => [f.key, f.key, f.type]));
  assert.deepEqual(doc.context[0].fields, element.fields.map((f) => f.key));
  assert.deepEqual([doc.manifest.standard.version, doc.operatorSet.version, doc.manifest.status], ['0.2.0', '0.2.0', 'draft']);
});

test('E5: no parameter, no conversion, no number in the tree and only whitelisted operators', () => {
  assert.deepEqual([doc.parameters, doc.conversions], [[], undefined]);
  const ops = new Set();
  walk(doc.computation, (v) => { if (typeof v === 'number') assert.fail('number in tree'); if (v && typeof v === 'object' && 'op' in v) ops.add(v.op); });
  assert.ok([...ops].every((o) => WHITELIST_OPS.includes(o)));
});

test('E5: records through the binder give the hand-calculated count', () => {
  for (const c of fx.viaContext) {
    const r = runAnalytic({ prepared: prep.prepared, context: context(c.records), supplied: {}, evaluationTime: '2026-03-02T12:00:00Z' });
    assert.equal(r.ok, true, c.case);
    assert.deepEqual(r.results[0].value, { amount: c.expectedCount, unit: '1' }, c.case);
  }
});

test('E5: supplied input states give the hand-calculated count', () => {
  for (const c of fx.viaSupplied) {
    const inputs = Object.fromEntries(Object.entries(c.states).map(([k, s]) => [k, s === 'present' ? { state: s, value: { t: 'number', v: 1, unit: doc.inputs.find((i) => i.key === k).units[0] } } : { state: s }]));
    const ev = evaluateOutput({ prepared: prep.prepared, outputId: 'documentedCount', inputs, parameters: {} });
    assert.equal(ev.ok, true, c.case);
    assert.equal(ev.value.v, c.expectedCount, c.case);
  }
});

test('E5a: one present integer record with its unit is counted (the E5 gap is closed)', () => {
  const ctx = context([{ key: 'hr', value: 70 }]);
  ctx.observations[0].unit = '/min';
  const r = runAnalytic({ prepared: prep.prepared, context: ctx, supplied: {}, evaluationTime: '2026-03-02T12:00:00Z' });
  assert.deepEqual([r.ok, r.results[0].value], [true, { amount: 1, unit: '1' }]);
});

test('E5: text is plain and says the count is not about quality of care or a recommendation', () => {
  walk(doc, (v) => { if (typeof v === 'string') assert.doesNotMatch(v, /[<>]|https?:/); });
  assert.match(doc.interpretation.prohibited.join(' '), /quality or timeliness of care/);
  assert.match(doc.interpretation.prohibited.join(' '), /recommendation, alert or order/);
  assert.deepEqual(doc.evidence.sources, []);
});
