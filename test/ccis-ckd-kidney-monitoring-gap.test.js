// Row E8: the kidney-function monitoring-gap analytic. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analytics } from '../ccis-sdk-analytics.js';
import { WHITELIST_OPS, prepareAnalytic } from '../ccis-exec.js';
import { runAnalytic } from '../ccis-bind.js';
import { compareRoutes, canonicalize, checksumOf } from '../ccis-compile.js';
import { validateArtefact } from '../ccis-validator.js';

const eco = new URL('../ccis/examples/ecosystem/', import.meta.url);
const fileText = readFileSync(new URL('ckd.kidney-function-monitoring-gap.analytics.json', eco), 'utf8');
const doc = JSON.parse(fileText);
const element = JSON.parse(readFileSync(new URL('ckd.kidney-function.element.json', eco), 'utf8'));
const fx = JSON.parse(readFileSync(new URL('../ccis/fixtures/ecosystem/ckd-kidney-monitoring-gap/cases.json', import.meta.url), 'utf8'));
const PINNED = 'sha256:1dc9dbd26df68c4a41b22d7666f3619ac215b3ad166c0fdb8130446f38dad06c';
const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v);
const walk = (v, fn) => { fn(v); if (Array.isArray(v)) v.forEach((x) => walk(x, fn)); else if (v && typeof v === 'object') Object.values(v).forEach((x) => walk(x, fn)); };
const prep = prepareAnalytic({ analytic: doc, checksum: checksumOf(canonicalize(doc).text), runtime: { limits: { maxSteps: 1000, maxDepth: 24, maxOutputBytes: 65536 } } });
assert.equal(prep.ok, true);
const obs = (r, i) => ({ id: `o${i}`, concept: { id: `ckd.kidney-function.${r.key}` }, status: r.status ?? 'final', effective: { value: r.effective, zone: 'stated' }, ...(r.state ? { state: r.state } : { kind: 'quantity', value: r.value, unit: r.unit }) });
const run = (c) => runAnalytic({ prepared: prep.prepared, context: { contextForm: 'ccis-context/1', observations: c.records.map(obs) }, supplied: c.supplied ?? {}, evaluationTime: fx.evaluationTime });
const shown = (r) => Object.fromEntries(r.results.map((x) => [x.outputId, x.value?.amount ?? x.value?.label ?? x.state]));
const cases = (names) => fx.cases.filter((c) => names.includes(c.case));

test('E8: validates with the element known; every layer passes, nothing worse than a unit warning', () => {
  const r = validateArtefact(doc, { known: [element] });
  assert.deepEqual(r.diagnostics.filter((d) => d.severity !== 'warning' || d.ruleId !== 'CCIS-V4-011'), []);
  for (const [layer, v] of Object.entries(r.layers)) assert.equal(v.outcome, 'passed', layer);
});

test('E8: canonical bytes are stable, the checksum is pinned and the SDK route is identical', () => {
  assert.equal(checksumOf(canonicalize(doc).text), PINNED);
  assert.equal(compareRoutes([{ name: 'json', input: fileText }, { name: 'code', input: analytics(JSON.parse(fileText)) }]).identical, true);
  assert.equal(fileText, `${JSON.stringify(sorted(analytics(JSON.parse(fileText))), null, 2)}\n`);
});

test('E8: exact element pin; all three inputs match the element and pick the latest record', () => {
  assert.deepEqual(doc.manifest.references, [{ id: 'ckd.kidney-function', type: 'contextual-element', version: '0.1.0' }]);
  assert.deepEqual(doc.inputs.map((i) => [i.key, i.field, i.type, i.units, i.pick]), element.fields.map((f) => [f.key, f.key, f.type, f.units, 'latest']));
  assert.deepEqual([doc.manifest.id, doc.manifest.standard.version, doc.operatorSet.version, doc.manifest.status], ['ckd.kidney-function-monitoring-gap', '0.2.0', '0.2.0', 'draft']);
});

test('E8: all three intervals are disabled, the tree has no number and only whitelisted operators', () => {
  assert.deepEqual(doc.parameters.map((p) => [p.id, p.kind, p.enabledByDefault]), [['egfrInterval', 'duration', false], ['creatInterval', 'duration', false], ['uacrInterval', 'duration', false]]);
  const ops = new Set();
  walk(doc.computation, (v) => { if (typeof v === 'number') assert.fail('number in tree'); if (v && typeof v === 'object' && 'op' in v) ops.add(v.op); });
  assert.ok([...ops].every((o) => WHITELIST_OPS.includes(o)));
  assert.equal(doc.conversions, undefined);
});

test('E8: with no interval supplied the elapsed minutes are given and every gap is parameter-not-enabled', () => {
  for (const c of cases(['defaults-no-interval', 'none-recorded-interval-disabled'])) {
    const r = run(c);
    assert.equal(r.ok, true, c.case);
    assert.deepEqual(shown(r), c.expect, c.case);
  }
});

test('E8: equal to the interval is within; one minute longer is beyond; an offset time is its UTC instant', () => {
  for (const c of cases(['interval-equal-is-within', 'interval-one-minute-short', 'offset-time-same-instant'])) {
    const r = run(c);
    assert.equal(r.ok, true, c.case);
    assert.deepEqual(shown(r), c.expect, c.case);
  }
});

test('E8: latest record by effective time; a tie, an unreadable time, a missing or not-collected record give indeterminate; a future record gives conflict', () => {
  const names = ['latest-of-two-egfr', 'tie-for-latest', 'unreadable-time-among-several', 'newer-entered-in-error-ignored', 'future-dated-egfr', 'none-recorded-interval-enabled', 'egfr-not-collected'];
  for (const c of cases(names)) {
    const r = run(c);
    assert.equal(r.ok, true, c.case);
    assert.deepEqual(shown(r), c.expect, c.case);
  }
  assert.equal(fx.cases.length, 12);
});

test('E8: a unit the element does not declare refuses the whole run (B-004); text is plain and carries the prohibitions', () => {
  const r = run(fx.undeclaredUnit);
  assert.deepEqual([r.ok, r.refusal.id], [false, fx.undeclaredUnit.refusal]);
  assert.match(doc.limitations.items.join(' '), /whole run refuse/);
  walk(doc, (v) => { if (typeof v === 'string') assert.doesNotMatch(v, /[<>]|https?:/); });
  assert.match(doc.interpretation.prohibited.join(' '), /due date, a quality or timeliness measure/);
  assert.match(doc.interpretation.prohibited.join(' '), /recommendation, alert or order/);
  assert.deepEqual(doc.evidence.sources, []);
});
