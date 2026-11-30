// Row 5.1c2: the binder reads `pick: previous`. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analytics, input, runTime, op } from '../ccis-sdk-analytics.js';
import { prepareAnalytic } from '../ccis-exec.js';
import { runAnalytic, bindContext } from '../ccis-bind.js';
import { canonicalize, checksumOf } from '../ccis-compile.js';

const AT = '2026-03-02T12:00:00Z';
const build = () => analytics(JSON.parse(JSON.stringify({
  computation: [{ expr: op('time-diff', input('last'), runTime()), output: 'sinceLatest' }, { expr: op('time-diff', input('prev'), runTime()), output: 'sincePrevious' }],
  context: [{ fields: ['arrivalTime'], ref: { id: 'core.event-times', range: '^0.1.0', type: 'contextual-element' } }],
  evidence: { sources: [], statement: 'No evidence is claimed. None has been reviewed.' },
  executionProfile: { maxDepth: 24, maxOutputBytes: 65536, maxSteps: 1000 },
  inputs: [
    { element: 'core.event-times', field: 'arrivalTime', key: 'last', onMissing: 'indeterminate', type: 'datetime', pick: 'latest' },
    { element: 'core.event-times', field: 'arrivalTime', key: 'prev', onMissing: 'indeterminate', type: 'datetime', pick: 'previous' },
  ],
  intendedUsers: ['Local reviewers of care processes'],
  interpretation: { meaning: 'Minutes from the value of each record to the evaluation time.', prohibited: ['Do not use any output as a recommendation, alert or order.'] },
  limitations: { items: ['Synthetic test analytic.'], statement: 'Describes elapsed time only. It is not decision support.' },
  manifest: { id: 'test.previous-record', name: 'Test: latest and previous record', publisher: { name: 'Synthetic test publisher' }, references: [{ id: 'core.event-times', type: 'contextual-element', version: '0.1.0' }], standard: { version: '0.2.0' }, status: 'draft', type: 'analytics-package', version: '0.1.0' },
  operatorSet: { name: 'ccis-core-ops', version: '0.2.0' },
  outputs: ['sinceLatest', 'sincePrevious'].map((id) => ({ carries: ['warnings', 'limitations', 'missingDataNotes'], id, kind: 'value', states: ['indeterminate'], unit: 'min', valueType: 'quantity' })),
  parameters: [],
  population: 'Synthetic.',
  provenance: { basis: 'None.', origin: 'Synthetic test for row 5.1c2.' },
  question: 'How long before the evaluation time was the value of each record?',
})));
const prep = () => { const d = build(); const r = prepareAnalytic({ analytic: d, checksum: checksumOf(canonicalize(d).text), runtime: { limits: { maxSteps: 1000, maxDepth: 24, maxOutputBytes: 65536 } } }); assert.equal(r.ok, true, JSON.stringify(r)); return r.prepared; };
const P = prep();
// A record: effective time, and the datetime value it holds.
const rec = (effective, value, extra = {}) => ({ concept: { id: 'core.event-times.arrival-time' }, status: 'final', kind: 'datetime', value: { value, zone: 'stated' }, ...(effective === undefined ? {} : { effective: { value: effective, zone: 'stated' } }), ...extra });
const ctx = (...obs) => ({ contextForm: 'ccis-context/1', observations: obs.map((o, i) => ({ id: `o${i}`, ...o })) });
const run = (c, prepared = P) => { const r = runAnalytic({ prepared, context: c, supplied: {}, evaluationTime: AT }); assert.equal(r.ok, true, JSON.stringify(r)); return Object.fromEntries(r.results.map((x) => [x.outputId ?? x.output ?? x.id, x])); };
const val = (x) => x.value?.amount;


// Values are the datetimes held; AT is 2026-03-02T12:00Z. A value 36 h before AT is 2160 min, 12 h is 720, 24 h is 1440.
const A = rec('2026-03-01T00:00:00Z', '2026-03-01T00:00:00Z'); // oldest, value 2160 min before AT
const B = rec('2026-03-01T12:00:00Z', '2026-03-01T12:00:00Z'); // middle, value 1440 min before AT
const C = rec('2026-03-02T00:00:00Z', '2026-03-02T00:00:00Z'); // newest, value 720 min before AT

test('5.1c2: three records give the middle one as previous; latest still gives the newest', () => {
  const r = run(ctx(A, C, B));
  assert.deepEqual([val(r.sinceLatest), val(r.sincePrevious)], [720, 1440]);
});

test('5.1c2: one record, previous is absent and latest is present', () => {
  const r = run(ctx(B));
  assert.equal(val(r.sinceLatest), 1440);
  assert.equal(val(r.sincePrevious), undefined);
  const b = bindContext({ prepared: P, context: ctx(B) });
  assert.deepEqual([b.inputs.last.state, b.inputs.prev.state], ['present', 'absent']);
});

test('5.1c2: no record, both inputs absent and no number', () => {
  const r = run(ctx());
  assert.equal(val(r.sinceLatest), undefined);
  assert.equal(val(r.sincePrevious), undefined);
  assert.deepEqual(['last', 'prev'].map((k) => bindContext({ prepared: P, context: ctx() }).inputs[k].state), ['absent', 'absent']);
});

test('5.1c2: a tie for the latest makes both conflicting', () => {
  const C2 = rec('2026-03-02T00:00:00Z', '2026-03-02T03:00:00Z');
  const r = run(ctx(A, C, C2));
  assert.equal(val(r.sinceLatest), undefined);
  assert.equal(val(r.sincePrevious), undefined);
  const b = bindContext({ prepared: P, context: ctx(A, C, C2) });
  assert.deepEqual([b.inputs.last.state, b.inputs.prev.state], ['conflicting', 'conflicting']);
});

test('5.1c2: a tie for second place only: previous conflicting, latest present', () => {
  const B2 = rec('2026-03-01T12:00:00Z', '2026-03-01T18:00:00Z');
  const b = bindContext({ prepared: P, context: ctx(B, B2, C) });
  assert.equal(b.inputs.last.state, 'present');
  assert.equal(b.inputs.prev.state, 'conflicting');
  assert.equal(val(run(ctx(B, B2, C)).sinceLatest), 720);
});

test('5.1c2: an unreadable time among two or more records: previous conflicting', () => {
  const bad = rec('not a time', '2026-03-01T06:00:00Z');
  const b = bindContext({ prepared: P, context: ctx(A, bad, C) });
  assert.equal(b.inputs.prev.state, 'conflicting');
  assert.equal(val(run(ctx(A, bad, C)).sincePrevious), undefined);
});

test('5.1c2: an entered-in-error newest record is ignored', () => {
  const E = rec('2026-03-02T09:00:00Z', '2026-03-02T09:00:00Z', { status: 'entered-in-error' });
  const r = run(ctx(A, B, E));
  assert.deepEqual([val(r.sinceLatest), val(r.sincePrevious)], [1440, 2160]);
});

test('5.1c2: the result is byte-identical when the records are listed in another order', () => {
  const one = canonicalize(run(ctx(A, B, C))).text;
  const two = canonicalize(run(ctx(C, A, B))).text;
  const three = canonicalize(run(ctx(B, C, A))).text;
  assert.equal(one, two);
  assert.equal(one, three);
});
