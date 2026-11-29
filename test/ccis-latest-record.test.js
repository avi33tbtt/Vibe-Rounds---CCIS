// Row E6b1: input `pick: latest` and the reserved reference `record-time`. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analytics, runTime, recordTime, input, op } from '../ccis-sdk-analytics.js';
import { prepareAnalytic, evaluateOutput } from '../ccis-exec.js';
import { compareRoutes, canonicalize, checksumOf } from '../ccis-compile.js';
import { validateArtefact } from '../ccis-validator.js';

const eco = new URL('../ccis/examples/ecosystem/', import.meta.url);
const element = JSON.parse(readFileSync(new URL('core.event-times.element.json', eco), 'utf8'));
const e7Text = readFileSync(new URL('dm.glycaemic-documentation-completeness.analytics.json', eco), 'utf8');
const E7_PINNED = 'sha256:979191ffb560b3d990cb79f9a2eea05b4ecff7cdc51d03319980ae07b78f3f03';
const RUNTIME = { limits: { maxSteps: 1000, maxDepth: 24, maxOutputBytes: 65536 } };
const MIN = 60000;
const AT = Date.UTC(2026, 2, 2, 12, 0, 0); // 2026-03-02T12:00:00Z
const REC = Date.UTC(2026, 2, 1, 12, 0, 0); // 2026-03-01T12:00:00Z, one day before AT: 1440 min

const spec = (expr = op('time-diff', recordTime('glu'), runTime()), pick = 'latest') => JSON.parse(JSON.stringify({
  computation: [{ expr, output: 'sinceRecord' }],
  context: [{ fields: ['arrivalTime'], ref: { id: 'core.event-times', range: '^0.1.0', type: 'contextual-element' } }],
  evidence: { sources: [], statement: 'No evidence is claimed. None has been reviewed.' },
  executionProfile: { maxDepth: 24, maxOutputBytes: 65536, maxSteps: 1000 },
  inputs: [{ element: 'core.event-times', field: 'arrivalTime', key: 'glu', onMissing: 'needs-data', type: 'datetime', ...(pick ? { pick } : {}) }],
  intendedUsers: ['Local reviewers of care processes'],
  interpretation: { meaning: 'Minutes from the time of the latest record to the evaluation time.', prohibited: ['Do not use any output as a recommendation, alert or order.'] },
  limitations: { items: ['Synthetic test analytic.'], statement: 'Describes elapsed time only. It is not decision support.' },
  manifest: { id: 'test.since-record', name: 'Test: minutes since the latest record', publisher: { name: 'Synthetic test publisher' }, references: [{ id: 'core.event-times', type: 'contextual-element', version: '0.1.0' }], standard: { version: '0.2.0' }, status: 'draft', type: 'analytics-package', version: '0.1.0' },
  operatorSet: { name: 'ccis-core-ops', version: '0.2.0' },
  outputs: [{ carries: ['warnings', 'limitations', 'missingDataNotes'], id: 'sinceRecord', kind: 'value', states: ['needs-data'], unit: 'min', valueType: 'quantity' }],
  parameters: [],
  population: 'Synthetic.',
  provenance: { basis: 'None.', origin: 'Synthetic test for row E6b1.' },
  question: 'How many minutes before the evaluation time was the latest record made?',
}));
const doc = analytics(spec());
const prepOf = (d) => prepareAnalytic({ analytic: d, checksum: checksumOf(canonicalize(d).text), runtime: RUNTIME });
const prep = (d = doc) => { const r = prepOf(d); assert.equal(r.ok, true, JSON.stringify(r)); return r.prepared; };
const run = (glu, evaluationTime = { t: 'instant', ms: AT }) => evaluateOutput({ prepared: prep(), outputId: 'sinceRecord', inputs: { glu }, parameters: {}, evaluationTime });
const present = (time, ms = REC) => ({ state: 'present', value: { t: 'instant', ms }, ...(time === undefined ? {} : { time }) });
const walk = (v, fn) => { fn(v); if (Array.isArray(v)) v.forEach((x) => walk(x, fn)); else if (v && typeof v === 'object') Object.values(v).forEach((x) => walk(x, fn)); };

test('E6b1: an analytic using pick and record-time validates; every layer passes', () => {
  const r = validateArtefact(doc, { known: [element] });
  assert.deepEqual(r.diagnostics.filter((d) => d.severity === 'error'), []);
  for (const [layer, v] of Object.entries(r.layers)) assert.equal(v.outcome, 'passed', layer);
});

test('E6b1: an existing analytic (E7) is byte-identical and keeps its pinned checksum', () => {
  assert.equal(checksumOf(canonicalize(JSON.parse(e7Text)).text), E7_PINNED);
  assert.equal(e7Text.includes('record-time') || e7Text.includes('"pick"'), false);
});

test('E6b1: time-diff(record-time, evaluation-time) is 1440 min for 2026-03-01T12:00Z and 2026-03-02T12:00Z', () => {
  const r = run(present({ t: 'instant', ms: REC }));
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepEqual([r.value.v, r.value.unit], [1440, 'min']);
});

test('E6b1: a present input with no time gives an unknown (unreadable), no number', () => {
  const r = run(present());
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal('v' in r.value, false);
  assert.deepEqual(JSON.parse(JSON.stringify(r.value)).because ?? r.value.because, [{ kind: 'input', id: 'glu', state: 'unreadable' }]);
});

test('E6b1: an absent input gives an unknown with state absent, no number', () => {
  const r = run({ state: 'absent' });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal('v' in r.value, false);
  assert.deepEqual(r.value.because, [{ kind: 'input', id: 'glu', state: 'absent' }]);
});

test('E6b1: record-time on an input without pick: validator V4-003, executor X-005', () => {
  const bad = analytics(spec(undefined, null));
  const v = validateArtefact(bad, { known: [element] });
  assert.ok(v.diagnostics.some((d) => d.ruleId === 'CCIS-V4-003' && d.severity === 'error'), JSON.stringify(v.diagnostics));
  const r = prepOf(bad);
  assert.equal(r.ok, false);
  assert.ok(r.refusals.map((x) => x.id).includes('X-005'));
});

test('E6b1: an undeclared id is X-004 at prepare; a malformed time is X-014 (string, fraction, wrong type)', () => {
  const bad = JSON.parse(JSON.stringify(doc));
  bad.computation[0].expr.args[0] = { ref: 'record-time', id: 'nope' };
  const r = prepOf(bad);
  assert.equal(r.ok, false);
  assert.ok(r.refusals.map((x) => x.id).includes('X-004'));
  for (const t of ['2026-03-01T12:00:00Z', { t: 'instant', ms: 1.5 }, { t: 'number', v: 1, unit: 'min' }, null]) {
    const e = run(present(t));
    assert.deepEqual([e.ok, e.refusal?.id], [false, 'X-014'], JSON.stringify(t));
  }
});

test('E6b1: SDK route and JSON route are identical; text is plain', () => {
  const text = JSON.stringify(spec());
  assert.equal(compareRoutes([{ name: 'json', input: text }, { name: 'code', input: analytics(JSON.parse(text)) }]).identical, true);
  assert.throws(() => analytics(spec(undefined, 'first')));
  walk(doc, (v) => { if (typeof v === 'string') assert.doesNotMatch(v, /[<>]|https?:/); });
});
