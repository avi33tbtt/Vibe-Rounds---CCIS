// Row E6b2: the binder picks the latest record and passes its time. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analytics, input, recordTime, runTime, op } from '../ccis-sdk-analytics.js';
import { prepareAnalytic } from '../ccis-exec.js';
import { runAnalytic, bindContext } from '../ccis-bind.js';
import { canonicalize, checksumOf } from '../ccis-compile.js';

const AT = '2026-03-02T12:00:00Z';
const build = (pick) => analytics(JSON.parse(JSON.stringify({
  computation: [{ expr: op('time-diff', pick ? recordTime('glu') : input('glu'), runTime()), output: 'sinceRecord' }, { expr: op('time-diff', input('glu'), runTime()), output: 'sinceValue' }],
  context: [{ fields: ['arrivalTime'], ref: { id: 'core.event-times', range: '^0.1.0', type: 'contextual-element' } }],
  evidence: { sources: [], statement: 'No evidence is claimed. None has been reviewed.' },
  executionProfile: { maxDepth: 24, maxOutputBytes: 65536, maxSteps: 1000 },
  inputs: [{ element: 'core.event-times', field: 'arrivalTime', key: 'glu', onMissing: 'indeterminate', type: 'datetime', ...(pick ? { pick } : {}) }],
  intendedUsers: ['Local reviewers of care processes'],
  interpretation: { meaning: 'Minutes from the latest record to the evaluation time.', prohibited: ['Do not use any output as a recommendation, alert or order.'] },
  limitations: { items: ['Synthetic test analytic.'], statement: 'Describes elapsed time only. It is not decision support.' },
  manifest: { id: 'test.since-record', name: 'Test: minutes since the latest record', publisher: { name: 'Synthetic test publisher' }, references: [{ id: 'core.event-times', type: 'contextual-element', version: '0.1.0' }], standard: { version: '0.2.0' }, status: 'draft', type: 'analytics-package', version: '0.1.0' },
  operatorSet: { name: 'ccis-core-ops', version: '0.2.0' },
  outputs: ['sinceRecord', 'sinceValue'].map((id) => ({ carries: ['warnings', 'limitations', 'missingDataNotes'], id, kind: 'value', states: ['indeterminate'], unit: 'min', valueType: 'quantity' })),
  parameters: [],
  population: 'Synthetic.',
  provenance: { basis: 'None.', origin: 'Synthetic test for row E6b2.' },
  question: 'How long before the evaluation time was the latest record made?',
})));
const prep = (pick) => { const d = build(pick); const r = prepareAnalytic({ analytic: d, checksum: checksumOf(canonicalize(d).text), runtime: { limits: { maxSteps: 1000, maxDepth: 24, maxOutputBytes: 65536 } } }); assert.equal(r.ok, true, JSON.stringify(r)); return r.prepared; };
const P = prep('latest');
// A record: effective time, and the datetime value it holds.
const rec = (effective, value, extra = {}) => ({ concept: { id: 'core.event-times.arrival-time' }, status: 'final', kind: 'datetime', value: { value, zone: 'stated' }, ...(effective === undefined ? {} : { effective: { value: effective, zone: 'stated' } }), ...extra });
const ctx = (...obs) => ({ contextForm: 'ccis-context/1', observations: obs.map((o, i) => ({ id: `o${i}`, ...o })) });
const run = (c, prepared = P) => { const r = runAnalytic({ prepared, context: c, supplied: {}, evaluationTime: AT }); assert.equal(r.ok, true, JSON.stringify(r)); return Object.fromEntries(r.results.map((x) => [x.outputId ?? x.output ?? x.id, x])); };
const val = (x) => x.value?.amount;

const OLD = rec('2026-03-01T12:00:00Z', '2026-03-01T00:00:00Z'); // value 36 h before AT
const NEW = rec('2026-03-02T06:00:00Z', '2026-03-02T00:00:00Z'); // value 12 h before AT

test('E6b2: of two records the later effective time is picked (360 min; its own value, 720 min)', () => {
  const r = run(ctx(OLD, NEW));
  assert.deepEqual([val(r.sinceRecord), val(r.sinceValue)], [360, 720]);
});

test('E6b2: the order of the records does not matter', () => {
  assert.deepEqual(run(ctx(NEW, OLD)), run(ctx(OLD, NEW)));
});

test('E6b2: two records with the same latest effective time are conflicting; no number', () => {
  const r = run(ctx(OLD, rec('2026-03-02T06:00:00Z', '2026-03-02T01:00:00Z'), NEW));
  assert.equal(bindContext({ prepared: P, context: ctx(OLD, NEW, rec('2026-03-02T06:00:00Z', '2026-03-02T01:00:00Z')) }).inputs.glu.state, 'conflicting');
  for (const x of Object.values(r)) assert.equal(typeof val(x), 'undefined');
});

test('E6b2: several records with one unreadable effective time are conflicting', () => {
  const noZone = { ...NEW, effective: { value: '2026-03-02T06:00:00', zone: 'stated' } };
  assert.equal(bindContext({ prepared: P, context: ctx(OLD, noZone) }).inputs.glu.state, 'conflicting');
});

test('E6b2: one record reads its time from effective: 1440 min for 2026-03-01T12:00Z', () => {
  assert.equal(val(run(ctx(OLD)).sinceRecord), 1440);
});

test('E6b2: a newer entered-in-error record is ignored', () => {
  const r = run(ctx(OLD, rec('2026-03-02T11:00:00Z', '2026-03-02T11:00:00Z', { status: 'entered-in-error' })));
  assert.equal(val(r.sinceRecord), 1440);
});

test('E6b2: an offset time equals its UTC instant (0 min); an input without pick stays conflicting', () => {
  assert.equal(val(run(ctx(rec('2026-03-02T17:30:00+05:30', '2026-03-02T00:00:00Z'))).sinceRecord), 0);
  const noPick = prep(null);
  assert.equal(bindContext({ prepared: noPick, context: ctx(OLD, NEW) }).inputs.glu.state, 'conflicting');
});

test('E6b2: a latest record that is not-collected gives that state; no record gives absent; no number either way', () => {
  const nc = { concept: { id: 'core.event-times.arrival-time' }, status: 'final', kind: 'datetime', state: 'not-collected', effective: { value: '2026-03-02T09:00:00Z', zone: 'stated' } };
  assert.equal(bindContext({ prepared: P, context: ctx(OLD, nc) }).inputs.glu.state, 'not-collected');
  assert.equal(bindContext({ prepared: P, context: ctx() }).inputs.glu.state, 'absent');
  for (const x of Object.values(run(ctx(OLD, nc)))) assert.equal(typeof val(x), 'undefined');
});
