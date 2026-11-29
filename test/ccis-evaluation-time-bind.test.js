// Row E6a2: the binder hands the evaluation time to the executor. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analytics, input, op, runTime } from '../ccis-sdk-analytics.js';
import { prepareAnalytic } from '../ccis-exec.js';
import { runAnalytic } from '../ccis-bind.js';
import { canonicalize, checksumOf } from '../ccis-compile.js';

const AT = '2026-03-02T12:00:00Z';
const doc = analytics(JSON.parse(JSON.stringify({
  computation: [{ expr: op('time-diff', input('arr'), runTime()), output: 'sinceArrival' }],
  context: [{ fields: ['arrivalTime'], ref: { id: 'core.event-times', range: '^0.1.0', type: 'contextual-element' } }],
  evidence: { sources: [], statement: 'No evidence is claimed. None has been reviewed.' },
  executionProfile: { maxDepth: 24, maxOutputBytes: 65536, maxSteps: 1000 },
  inputs: [{ element: 'core.event-times', field: 'arrivalTime', key: 'arr', onMissing: 'indeterminate', type: 'datetime' }],
  intendedUsers: ['Local reviewers of care processes'],
  interpretation: { meaning: 'Minutes from the recorded arrival time to the evaluation time.', prohibited: ['Do not use any output as a recommendation, alert or order.'] },
  limitations: { items: ['Synthetic test analytic.'], statement: 'Describes elapsed time only. It is not decision support.' },
  manifest: { id: 'test.since-arrival', name: 'Test: minutes since arrival', publisher: { name: 'Synthetic test publisher' }, references: [{ id: 'core.event-times', type: 'contextual-element', version: '0.1.0' }], standard: { version: '0.2.0' }, status: 'draft', type: 'analytics-package', version: '0.1.0' },
  operatorSet: { name: 'ccis-core-ops', version: '0.2.0' },
  outputs: [{ carries: ['warnings', 'limitations', 'missingDataNotes'], id: 'sinceArrival', kind: 'value', states: ['indeterminate'], unit: 'min', valueType: 'quantity' }],
  parameters: [],
  population: 'Synthetic.',
  provenance: { basis: 'None.', origin: 'Synthetic test for row E6a2.' },
  question: 'How many minutes before the evaluation time was arrival recorded?',
})));
const r0 = prepareAnalytic({ analytic: doc, checksum: checksumOf(canonicalize(doc).text), runtime: { limits: { maxSteps: 1000, maxDepth: 24, maxOutputBytes: 65536 } } });
assert.equal(r0.ok, true);
const T = (v) => ({ kind: 'datetime', value: { value: v, zone: 'stated' } });
const context = (obs) => ({ contextForm: 'ccis-context/1', observations: obs.map((o, i) => ({ id: `o${i}`, concept: { id: 'core.event-times.arrival-time' }, status: 'final', ...o })) });
const run = (obs, at = AT) => runAnalytic({ prepared: r0.prepared, context: context(obs), supplied: {}, evaluationTime: at });
const only = (r) => { assert.equal(r.ok, true, JSON.stringify(r)); assert.equal(r.results.length, 1); return r.results[0]; };

test('E6a2: arrival one day before the evaluation time is 1440 min', () => {
  assert.deepEqual(only(run([T('2026-03-01T12:00:00Z')])).value, { amount: 1440, unit: 'min' });
});

test('E6a2: the same instant stated with an offset gives the same 1440 min', () => {
  assert.deepEqual(only(run([T('2026-03-01T12:00:00Z')], '2026-03-02T13:00:00+01:00')).value, { amount: 1440, unit: 'min' });
});

test('E6a2: an arrival one hour after the evaluation time gives -60, the sign is kept', () => {
  assert.deepEqual(only(run([T('2026-03-02T13:00:00Z')])).value, { amount: -60, unit: 'min' });
});

test('E6a2: no arrival record gives the indeterminate state, never a number or 0', () => {
  const r = only(run([]));
  assert.deepEqual([r.state, 'value' in r], ['indeterminate', false]);
});

test('E6a2: an arrival recorded not-collected gives indeterminate, never 0', () => {
  const r = only(run([{ state: 'not-collected' }]));
  assert.deepEqual([r.state, 'value' in r], ['indeterminate', false]);
  assert.match(r.missingDataNotes.join(' '), /not-collected/);
});

test('E6a2: an arrival that cannot be read as a time gives indeterminate, never a number', () => {
  const r = only(run([T('not a time')]));
  assert.deepEqual([r.state, 'value' in r], ['indeterminate', false]);
});

test('E6a2: a missing time or one with no offset is refused (B-003) before anything is evaluated', () => {
  for (const bad of [undefined, null, '2026-03-02T12:00:00', 'yesterday']) {
    const r = runAnalytic({ prepared: r0.prepared, context: context([T('2026-03-01T12:00:00Z')]), supplied: {}, evaluationTime: bad });
    assert.deepEqual([r.ok, r.refusal.id, 'results' in r], [false, 'B-003', false], String(bad));
  }
});

test('E6a2: the same context and time give byte-identical results', () => {
  const a = canonicalize(run([T('2026-03-01T12:00:00Z')]).results).text;
  assert.equal(canonicalize(run([T('2026-03-01T12:00:00Z')]).results).text, a);
  assert.match(a, /1440/);
});
