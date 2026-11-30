// Row 5.1c1: input member `pick: previous`, declaration side. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analytics, analyticsInput, input, op, recordTime, runTime } from '../ccis-sdk-analytics.js';
import { compareRoutes, canonicalize, checksumOf } from '../ccis-compile.js';
import { validateArtefact } from '../ccis-validator.js';

const eco = new URL('../ccis/examples/ecosystem/', import.meta.url);
const element = JSON.parse(readFileSync(new URL('core.event-times.element.json', eco), 'utf8'));
const e7Text = readFileSync(new URL('dm.glycaemic-documentation-completeness.analytics.json', eco), 'utf8');
const E7_PINNED = 'sha256:979191ffb560b3d990cb79f9a2eea05b4ecff7cdc51d03319980ae07b78f3f03';

const inp = (key, pick, field = 'arrivalTime') => ({ element: 'core.event-times', field, key, onMissing: 'needs-data', type: 'datetime', ...(pick ? { pick } : {}) });
const spec = (inputs, expr = op('time-diff', input('a'), input('b'))) => JSON.parse(JSON.stringify({
  computation: [{ expr, output: 'gap' }],
  context: [{ fields: ['arrivalTime'], ref: { id: 'core.event-times', range: '^0.1.0', type: 'contextual-element' } }],
  evidence: { sources: [], statement: 'No evidence is claimed. None has been reviewed.' },
  executionProfile: { maxDepth: 24, maxOutputBytes: 65536, maxSteps: 1000 },
  inputs,
  intendedUsers: ['Local reviewers of care processes'],
  interpretation: { meaning: 'Minutes between two records.', prohibited: ['Do not use any output as a recommendation, alert or order.'] },
  limitations: { items: ['Synthetic test analytic.'], statement: 'Describes elapsed time only. It is not decision support.' },
  manifest: { id: 'test.pick-previous', name: 'Test: pick previous', publisher: { name: 'Synthetic test publisher' }, references: [{ id: 'core.event-times', type: 'contextual-element', version: '0.1.0' }], standard: { version: '0.2.0' }, status: 'draft', type: 'analytics-package', version: '0.1.0' },
  operatorSet: { name: 'ccis-core-ops', version: '0.2.0' },
  outputs: [{ carries: ['warnings', 'limitations', 'missingDataNotes'], id: 'gap', kind: 'value', states: ['needs-data'], unit: 'min', valueType: 'quantity' }],
  parameters: [],
  population: 'Synthetic.',
  provenance: { basis: 'None.', origin: 'Synthetic test for row 5.1c1.' },
  question: 'How many minutes are between two records?',
}));
const GOOD = [inp('a', 'latest'), inp('b', 'previous')];
const rules = (doc, id) => validateArtefact(doc, { known: [element] }).diagnostics.filter((d) => d.ruleId === id);

test('5.1c1: previous beside latest on the same field builds and validates with no error', () => {
  const doc = analytics(spec(GOOD));
  assert.deepEqual(doc.inputs.map((i) => i.pick), ['latest', 'previous']);
  const r = validateArtefact(doc, { known: [element] });
  assert.deepEqual(r.diagnostics.filter((d) => d.severity === 'error'), [], JSON.stringify(r.diagnostics));
});

test('5.1c1: previous with no latest on the same field gives V4-019 at the input', () => {
  const d = rules(analytics(spec([inp('a', 'latest', 'onsetTime'), inp('b', 'previous')])), 'CCIS-V4-019');
  assert.deepEqual(d.map((x) => [x.severity, x.path]), [['error', '/inputs/1/pick']]);
});

test('5.1c1: a second previous for one field gives V4-019 once, at the second', () => {
  const d = rules(analytics(spec([...GOOD, inp('c', 'previous')])), 'CCIS-V4-019');
  assert.deepEqual(d.map((x) => x.path), ['/inputs/2/pick']);
});

test('5.1c1: record-time of a previous input is still V4-003', () => {
  const doc = analytics(spec(GOOD, op('time-diff', recordTime('b'), runTime())));
  assert.equal(rules(doc, 'CCIS-V4-003').length, 1);
});

test('5.1c1: pick "first" is refused by the SDK and by the schema (not by V4-019)', () => {
  assert.throws(() => analyticsInput(inp('a', 'first')));
  const raw = spec([inp('a', 'latest'), inp('b', 'first')]);
  const v = validateArtefact(raw, { known: [element] });
  assert.ok(v.diagnostics.some((d) => d.severity === 'error'));
  assert.equal(v.diagnostics.filter((d) => d.ruleId === 'CCIS-V4-019').length, 0);
});

test('5.1c1: an input without pick is unchanged and E7 keeps its pinned checksum', () => {
  assert.equal(analyticsInput(inp('a')).pick, undefined);
  assert.equal(checksumOf(canonicalize(JSON.parse(e7Text)).text), E7_PINNED);
  assert.equal(rules(analytics(spec([inp('a'), inp('b')])), 'CCIS-V4-019').length, 0);
});

test('5.1c1: the JSON route and the code route give identical bytes', () => {
  const s = spec(GOOD);
  const r = compareRoutes([{ name: 'json', input: JSON.stringify(s) }, { name: 'code', input: analytics(s) }]);
  assert.equal(r.identical, true, JSON.stringify(r));
});

test('5.1c1: the bundled validator and the schema agree on a good and a bad case', () => {
  const good = validateArtefact(analytics(spec(GOOD)), { known: [element] });
  const bad = validateArtefact(spec([inp('a', 'latest'), inp('b', 'oldest')]), { known: [element] });
  assert.equal(good.layers.structural.outcome, 'passed');
  assert.notEqual(bad.layers.structural.outcome, 'passed');
});
