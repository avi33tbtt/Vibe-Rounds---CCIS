// Row 5.2c1: template 6, the recorded follow-up time position. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analytics } from '../ccis-sdk-analytics.js';
import { prepareAnalytic } from '../ccis-exec.js';
import { runAnalytic } from '../ccis-bind.js';
import { compareRoutes, canonicalize, checksumOf } from '../ccis-compile.js';
import { validateArtefact } from '../ccis-validator.js';
import { followUpTimeAnalytic, followUpTimePositionSpec } from '../ccis-template-follow-up.js';

const eco = new URL('../ccis/examples/ecosystem/', import.meta.url);
const fileText = readFileSync(new URL('core.follow-up-recorded-time-position.analytics.json', eco), 'utf8');
const doc = JSON.parse(fileText);
const element = JSON.parse(readFileSync(new URL('core.follow-up.element.json', eco), 'utf8'));
const fx = JSON.parse(readFileSync(new URL('../ccis/fixtures/ecosystem/core-follow-up-time-position/cases.json', import.meta.url), 'utf8'));
const PINNED = 'sha256:9e20a040da8e884f83b3390cd458c6e76bb0e25a0bc1f205b8b2dc980a1fdff2';
const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v);
const prep = prepareAnalytic({ analytic: doc, checksum: checksumOf(canonicalize(doc).text), runtime: { limits: { maxSteps: 1000, maxDepth: 24, maxOutputBytes: 65536 } } });
assert.equal(prep.ok, true);
const obs = (r, i) => ({ id: `o${i}`, concept: { id: 'core.follow-up.follow-up-due-time' }, status: 'final', effective: { value: r.effective, zone: 'stated' }, ...(r.state ? { state: r.state } : { kind: 'datetime', value: { value: r.value, zone: 'stated' } }) });
const run = (c, records = c.records) => runAnalytic({ prepared: prep.prepared, context: { contextForm: 'ccis-context/1', observations: records.map(obs) }, supplied: {}, ...(c.noEvaluationTime ? {} : { evaluationTime: fx.evaluationTime }) });
const shown = (r) => Object.fromEntries(r.results.map((x) => [x.outputId, x.value?.label ?? x.state]));
const ofClass = (...names) => fx.cases.filter((c) => names.includes(c.class));
const checkAll = (cases) => { assert.ok(cases.length > 0); for (const c of cases) { const r = run(c); assert.equal(r.ok, true, c.case); assert.deepEqual(shown(r), c.expect, c.case); } };
const refused = (fn) => assert.throws(fn, (e) => e.name === 'SdkError' && e.code === 'S-004');

test('5.2c1: validates with the element known; every layer passes', () => {
  const r = validateArtefact(doc, { known: [element] });
  for (const [layer, v] of Object.entries(r.layers)) assert.equal(v.outcome, 'passed', layer);
  assert.equal(r.diagnostics.every((d) => d.severity === 'warning'), true);
});

test('5.2c1: the module output equals the file byte for byte; checksum pinned; the SDK route is identical', () => {
  const made = followUpTimeAnalytic(followUpTimePositionSpec(element));
  assert.equal(fileText, `${JSON.stringify(sorted(made), null, 2)}\n`);
  assert.equal(checksumOf(canonicalize(doc).text), PINNED);
  assert.equal(compareRoutes([{ name: 'json', input: fileText }, { name: 'code', input: analytics(JSON.parse(fileText)) }]).identical, true);
  assert.deepEqual(doc.manifest.references, [{ id: 'core.follow-up', type: 'contextual-element', version: element.manifest.version }]);
});

test('5.2c1: no parameter, conversion, number or forbidden word anywhere in the file', () => {
  assert.deepEqual(doc.parameters, []);
  assert.deepEqual(doc.conversions, []);
  assert.equal(/"(value|default|suggested|amount|interval)"\s*:/.test(fileText), false);
  assert.equal(/[:\[,]\s*-?\d+(\.\d+)?\s*[,\]}]/.test(JSON.stringify(doc.computation)), false);
  const labels = doc.outputs[0].labels;
  assert.deepEqual(labels, ['recorded-time-not-reached', 'recorded-time-reached']);
  assert.deepEqual(doc.outputs[0].states, ['indeterminate']);
  assert.equal(/\b(due|overdue|missed|late)\b/i.test(labels.join(' ')), false);
  assert.equal(doc.manifest.status, 'draft');
});

test('5.2c1: a numeric value, limit, default, interval, suggestion or parameter in the spec is refused (S-004)', () => {
  const base = followUpTimePositionSpec(element);
  for (const k of ['value', 'default', 'suggested', 'suggestion', 'amount', 'limit', 'interval']) refused(() => followUpTimeAnalytic({ ...base, [k]: 10 }));
  refused(() => followUpTimeAnalytic({ ...base, parameter: { id: 'x' } }));
  refused(() => followUpTimeAnalytic({ ...base, field: 'followUpArranged' }));
  refused(() => followUpTimeAnalytic({ ...base, field: 'nope' }));
});

test('5.2c1: normal and boundary cases give the hand-calculated labels; equal is reached', () => {
  checkAll(ofClass('normal', 'boundary'));
  assert.equal(ofClass('boundary').some((c) => c.case === 'equal' && c.expect.followUpTimePosition === 'recorded-time-reached'), true);
});

test('5.2c1: missing, conflicting, out-of-scope and unreadable give indeterminate; no evaluation time refuses the run (B-003)', () => {
  const unknown = ofClass('missing', 'conflicting', 'out-of-scope', 'unreadable-time');
  checkAll(unknown);
  for (const c of unknown) assert.equal(c.expect.followUpTimePosition, 'indeterminate', c.case);
  // No evaluation time: the binder refuses the whole run (B-003), so no label and no output is given (D-358).
  const [n] = ofClass('no-evaluation-time');
  const r = run(n);
  assert.equal(r.ok, false);
  assert.equal(r.refusal.id, 'B-003');
});

test('5.2c1: all fixture classes are present', () => {
  const classes = new Set(fx.cases.map((c) => c.class));
  for (const k of ['normal', 'boundary', 'missing', 'conflicting', 'out-of-scope', 'unreadable-time', 'no-evaluation-time']) assert.equal(classes.has(k), true, k);
});

test('5.2c1: two runs are byte-identical, also with the records in another order', () => {
  const c = ofClass('normal').find((x) => x.case === 'latest-by-time-not-order');
  const a = JSON.stringify(run(c));
  assert.equal(JSON.stringify(run(c)), a);
  assert.equal(JSON.stringify(run(c, [...c.records].reverse())), a);
});
