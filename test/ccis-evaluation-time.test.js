// Row E6a1: the reserved reference `evaluation-time`. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analytics, runTime as etRef, input, op } from '../ccis-sdk-analytics.js';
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

const spec = (expr = op('time-diff', input('arr'), etRef())) => JSON.parse(JSON.stringify({
  computation: [{ expr, output: 'sinceArrival' }],
  context: [{ fields: ['arrivalTime'], ref: { id: 'core.event-times', range: '^0.1.0', type: 'contextual-element' } }],
  evidence: { sources: [], statement: 'No evidence is claimed. None has been reviewed.' },
  executionProfile: { maxDepth: 24, maxOutputBytes: 65536, maxSteps: 1000 },
  inputs: [{ element: 'core.event-times', field: 'arrivalTime', key: 'arr', onMissing: 'needs-data', type: 'datetime' }],
  intendedUsers: ['Local reviewers of care processes'],
  interpretation: { meaning: 'Minutes from the recorded arrival time to the evaluation time.', prohibited: ['Do not use any output as a recommendation, alert or order.'] },
  limitations: { items: ['Synthetic test analytic.'], statement: 'Describes elapsed time only. It is not decision support.' },
  manifest: { id: 'test.since-arrival', name: 'Test: minutes since arrival', publisher: { name: 'Synthetic test publisher' }, references: [{ id: 'core.event-times', type: 'contextual-element', version: '0.1.0' }], standard: { version: '0.2.0' }, status: 'draft', type: 'analytics-package', version: '0.1.0' },
  operatorSet: { name: 'ccis-core-ops', version: '0.2.0' },
  outputs: [{ carries: ['warnings', 'limitations', 'missingDataNotes'], id: 'sinceArrival', kind: 'value', states: ['needs-data'], unit: 'min', valueType: 'quantity' }],
  parameters: [],
  population: 'Synthetic.',
  provenance: { basis: 'None.', origin: 'Synthetic test for row E6a1.' },
  question: 'How many minutes before the evaluation time was arrival recorded?',
}));
const doc = analytics(spec());
const prep = (d = doc) => { const r = prepareAnalytic({ analytic: d, checksum: checksumOf(canonicalize(d).text), runtime: RUNTIME }); assert.equal(r.ok, true, JSON.stringify(r)); return r.prepared; };
const arr = (ms) => ({ arr: { state: 'present', value: { t: 'instant', ms } } });
const ev = (inputs, evaluationTime) => evaluateOutput({ prepared: prep(), outputId: 'sinceArrival', inputs, parameters: {}, ...(evaluationTime === undefined ? {} : { evaluationTime }) });
const walk = (v, fn) => { fn(v); if (Array.isArray(v)) v.forEach((x) => walk(x, fn)); else if (v && typeof v === 'object') Object.values(v).forEach((x) => walk(x, fn)); };

test('E6a1: an analytic using the reference validates; every layer passes', () => {
  const r = validateArtefact(doc, { known: [element] });
  assert.deepEqual(r.diagnostics.filter((d) => d.severity === 'error'), []);
  for (const [layer, v] of Object.entries(r.layers)) assert.equal(v.outcome, 'passed', layer);
});

test('E6a1: an existing analytic (E7) is byte-identical and keeps its pinned checksum', () => {
  assert.equal(checksumOf(canonicalize(JSON.parse(e7Text)).text), E7_PINNED);
  assert.equal(e7Text.includes('evaluation-time'), false);
});

test('E6a1: time-diff(arrival, evaluation-time) is 1440 min one day later', () => {
  const r = ev(arr(AT - 1440 * MIN), { t: 'instant', ms: AT });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepEqual([r.value.v, r.value.unit], [1440, 'min']);
});

test('E6a1: the sign is not hidden: an arrival one hour after the evaluation time gives -60', () => {
  const r = ev(arr(AT + 60 * MIN), { t: 'instant', ms: AT });
  assert.equal(r.ok, true);
  assert.equal(r.value.v, -60);
});

test('E6a1: used with no evaluation time, the run is refused (X-019), no value', () => {
  const r = ev(arr(AT));
  assert.deepEqual([r.ok, r.refusal.id, 'value' in r], [false, 'X-019', false]);
});

test('E6a1: a malformed evaluation time is refused (X-019): a string, a fraction, a wrong type', () => {
  for (const bad of ['2026-03-02T12:00:00Z', { t: 'instant', ms: 1.5 }, { t: 'number', v: 1, unit: 'min' }, null]) {
    const r = ev(arr(AT), bad);
    assert.deepEqual([r.ok, r.refusal?.id], [false, 'X-019'], JSON.stringify(bad));
  }
});

test('E6a1: a reference carrying an id is refused at prepare (X-012), also the SDK refuses it', () => {
  const bad = JSON.parse(JSON.stringify(doc));
  bad.computation[0].expr.args[1] = { ref: 'evaluation-time', id: 'x' };
  const r = prepareAnalytic({ analytic: bad, checksum: checksumOf(canonicalize(bad).text), runtime: RUNTIME });
  assert.equal(r.ok, false);
  assert.ok(r.refusals.map((x) => x.id).includes('X-012'));
  assert.throws(() => etRef.call(null) && analytics(spec({ ref: 'evaluation-time', id: 'x' })));
});

test('E6a1: SDK route and JSON route are identical; text is plain', () => {
  const text = JSON.stringify(spec());
  assert.equal(compareRoutes([{ name: 'json', input: text }, { name: 'code', input: analytics(JSON.parse(text)) }]).identical, true);
  walk(doc, (v) => { if (typeof v === 'string') assert.doesNotMatch(v, /[<>]|https?:/); });
});
