// Row E10: the paired renal-glycaemic documentation analytic. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analytics } from '../ccis-sdk-analytics.js';
import { WHITELIST_OPS, prepareAnalytic } from '../ccis-exec.js';
import { runAnalytic } from '../ccis-bind.js';
import { compareRoutes, canonicalize, checksumOf } from '../ccis-compile.js';
import { validateArtefact } from '../ccis-validator.js';

const eco = new URL('../ccis/examples/ecosystem/', import.meta.url);
const fileText = readFileSync(new URL('dm-ckd.paired-renal-glycaemic-documentation.analytics.json', eco), 'utf8');
const doc = JSON.parse(fileText);
const dm = JSON.parse(readFileSync(new URL('dm.glycaemic-monitoring.element.json', eco), 'utf8'));
const ckd = JSON.parse(readFileSync(new URL('ckd.kidney-function.element.json', eco), 'utf8'));
const fx = JSON.parse(readFileSync(new URL('../ccis/fixtures/ecosystem/dm-ckd-paired-documentation/cases.json', import.meta.url), 'utf8'));
const PINNED = 'sha256:85c9f9f2a0e90267315a81f57905af697ac6e6efe2d52c0137e5367257eb0592';
const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v);
const walk = (v, fn) => { fn(v); if (Array.isArray(v)) v.forEach((x) => walk(x, fn)); else if (v && typeof v === 'object') Object.values(v).forEach((x) => walk(x, fn)); };
const prep = prepareAnalytic({ analytic: doc, checksum: checksumOf(canonicalize(doc).text), runtime: { limits: { maxSteps: 1000, maxDepth: 24, maxOutputBytes: 65536 } } });
assert.equal(prep.ok, true);
const el = { hba1c: 'dm.glycaemic-monitoring', egfr: 'ckd.kidney-function' };
const obs = (r, i) => ({ id: `o${i}`, concept: { id: `${el[r.key]}.${r.key}` }, status: r.status ?? 'final', effective: { value: r.effective, zone: 'stated' }, ...(r.state ? { state: r.state } : { kind: 'quantity', value: r.value, unit: r.unit }) });
const run = (c) => runAnalytic({ prepared: prep.prepared, context: { contextForm: 'ccis-context/1', observations: c.records.map(obs) }, supplied: c.supplied ?? {}, evaluationTime: fx.evaluationTime });
const shown = (r) => Object.fromEntries(r.results.map((x) => [x.outputId, x.value?.amount ?? x.value?.label ?? x.state]));
const cases = (names) => fx.cases.filter((c) => names.includes(c.case));
const check = (names) => { for (const c of cases(names)) { const r = run(c); assert.equal(r.ok, true, c.case); assert.deepEqual(shown(r), c.expect, c.case); } };

test('E10: validates with both elements known; every layer passes, nothing worse than a unit warning', () => {
  const r = validateArtefact(doc, { known: [dm, ckd] });
  assert.deepEqual(r.diagnostics.filter((d) => d.severity !== 'warning' || d.ruleId !== 'CCIS-V4-011'), []);
  for (const [layer, v] of Object.entries(r.layers)) assert.equal(v.outcome, 'passed', layer);
});

test('E10: canonical bytes are stable, the checksum is pinned and the SDK route is identical', () => {
  assert.equal(checksumOf(canonicalize(doc).text), PINNED);
  assert.equal(compareRoutes([{ name: 'json', input: fileText }, { name: 'code', input: analytics(JSON.parse(fileText)) }]).identical, true);
  assert.equal(fileText, `${JSON.stringify(sorted(analytics(JSON.parse(fileText))), null, 2)}\n`);
});

test('E10: exact pins on both elements; both inputs match their fields and pick the latest record', () => {
  assert.deepEqual(doc.manifest.references, [{ id: 'dm.glycaemic-monitoring', type: 'contextual-element', version: '0.1.0' }, { id: 'ckd.kidney-function', type: 'contextual-element', version: '0.1.0' }]);
  const f = (e, k) => e.fields.find((x) => x.key === k);
  assert.deepEqual(doc.inputs.map((i) => [i.element, i.key, i.type, i.units, i.pick]), [['dm.glycaemic-monitoring', 'hba1c', f(dm, 'hba1c').type, f(dm, 'hba1c').units, 'latest'], ['ckd.kidney-function', 'egfr', f(ckd, 'egfr').type, f(ckd, 'egfr').units, 'latest']]);
  assert.deepEqual([doc.manifest.id, doc.manifest.standard.version, doc.operatorSet.version, doc.manifest.status], ['dm-ckd.paired-renal-glycaemic-documentation', '0.2.0', '0.2.0', 'draft']);
});

test('E10: the window is disabled, the tree has no number and only whitelisted operators', () => {
  assert.deepEqual(doc.parameters.map((p) => [p.id, p.kind, p.enabledByDefault]), [['pairWindow', 'duration', false]]);
  const ops = new Set();
  walk(doc.computation, (v) => { if (typeof v === 'number') assert.fail('number in tree'); if (v && typeof v === 'object' && 'op' in v) ops.add(v.op); });
  assert.ok([...ops].every((o) => WHITELIST_OPS.includes(o)));
});

test('E10: with no window the span is given and the check is parameter-not-enabled; none recorded gives indeterminate span', () => {
  check(['defaults-no-window', 'none-recorded-no-window']);
});

test('E10: equal to the window is within; one minute longer is outside; order does not matter; same instant is 0', () => {
  check(['window-equal-is-within', 'window-one-minute-short', 'reversed-order-same-span', 'same-instant-zero-window']);
});

test('E10: latest record is used; a tie, unreadable time, missing or not-collected gives indeterminate; a future record gives conflict', () => {
  check(['latest-of-two-hba1c', 'tie-for-latest-hba1c', 'unreadable-time-among-several', 'newer-entered-in-error-ignored', 'future-dated-hba1c', 'hba1c-missing-window-enabled', 'egfr-not-collected']);
  assert.equal(fx.cases.length, 13);
});

test('E10: an undeclared unit refuses the whole run (B-004); text is plain and carries the prohibitions', () => {
  const r = run(fx.undeclaredUnit);
  assert.deepEqual([r.ok, r.refusal.id], [false, fx.undeclaredUnit.refusal]);
  assert.match(doc.limitations.items.join(' '), /whole run refuse/);
  walk(doc, (v) => { if (typeof v === 'string') assert.doesNotMatch(v, /[<>]|https?:/); });
  assert.match(doc.interpretation.prohibited.join(' '), /due date, a quality or timeliness measure/);
  assert.match(doc.interpretation.prohibited.join(' '), /recommendation, alert or order/);
  assert.deepEqual(doc.evidence.sources, []);
});
