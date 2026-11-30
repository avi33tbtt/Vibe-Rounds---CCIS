// Row 5.1a1: the parameter kind `quantity`, declaration side. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analytics, parameter, PARAMETER_KINDS, input, param, op } from '../ccis-sdk-analytics.js';
import { validateArtefact } from '../ccis-validator.js';

const eco = new URL('../ccis/examples/ecosystem/', import.meta.url);
const vitals = JSON.parse(readFileSync(new URL('core.vitals.element.json', eco), 'utf8'));
const P = { id: 'tempOffset', label: 'Temperature offset', kind: 'quantity', units: ['Cel'], allowedRange: { min: 0, max: 100 }, enabledByDefault: false, suppliedBy: 'Local clinician (role, not yet named)' };
const spec = (p = P) => JSON.parse(JSON.stringify({
  computation: [{ expr: op('sub', input('t'), param('tempOffset')), output: 'diff' }],
  context: [{ fields: ['temp'], ref: { id: 'core.vitals', range: '^0.1.0', type: 'contextual-element' } }],
  evidence: { sources: [], statement: 'No evidence is claimed. None has been reviewed.' },
  executionProfile: { maxDepth: 24, maxOutputBytes: 65536, maxSteps: 1000 },
  inputs: [{ element: 'core.vitals', field: 'temp', key: 't', onMissing: 'needs-data', type: 'quantity', units: ['Cel'] }],
  intendedUsers: ['Local reviewers of care processes'],
  interpretation: { meaning: 'The recorded temperature minus a supplied offset.', prohibited: ['Do not use any output as a recommendation, alert or order.'] },
  limitations: { items: ['Synthetic test analytic.'], statement: 'Describes a difference only. It is not decision support.' },
  manifest: { id: 'test.quantity-parameter', name: 'Test: quantity parameter', publisher: { name: 'Synthetic test publisher' }, references: [{ id: 'core.vitals', type: 'contextual-element', version: '0.1.0' }], standard: { version: '0.2.0' }, status: 'draft', type: 'analytics-package', version: '0.1.0' },
  operatorSet: { name: 'ccis-core-ops', version: '0.2.0' },
  outputs: [{ carries: ['warnings', 'limitations', 'missingDataNotes'], id: 'diff', kind: 'value', states: ['needs-data', 'parameter-not-enabled'], unit: 'Cel', valueType: 'quantity' }],
  parameters: [p],
  population: 'Synthetic.',
  provenance: { basis: 'None.', origin: 'Synthetic test for row 5.1a1.' },
  question: 'What is the recorded temperature minus a supplied offset?',
}));
const errors = (doc) => validateArtefact(doc, { known: [vitals] }).diagnostics.filter((d) => d.severity === 'error');

test('a quantity parameter builds and the artefact validates, every layer passing', () => {
  const doc = analytics(spec());
  assert.deepEqual(errors(doc), []);
  for (const [layer, v] of Object.entries(validateArtefact(doc, { known: [vitals] }).layers)) assert.equal(v.outcome, 'passed', layer);
  assert.ok(PARAMETER_KINDS.includes('quantity'));
});

test('missing units or allowedRange is refused', () => {
  for (const k of ['units', 'allowedRange']) {
    const { [k]: _, ...rest } = P;
    assert.throws(() => parameter(rest), (e) => e.code === 'S-004', k);
  }
});

test('enabledByDefault true is refused', () => {
  assert.throws(() => parameter({ ...P, enabledByDefault: true }));
});

test('a value, default or suggested member is refused', () => {
  for (const k of ['value', 'default', 'suggested']) assert.throws(() => parameter({ ...P, [k]: 5 }), k);
});

test('a parameter unit that differs from the input unit is a validator finding', () => {
  const doc = JSON.parse(JSON.stringify(analytics(spec())));
  doc.parameters[0].units = ['[degF]'];
  assert.ok(errors(doc).length > 0);
});

test('the three older kinds are unchanged', () => {
  assert.equal(parameter({ id: 'w', label: 'W', kind: 'duration', units: ['min'], allowedRange: { min: 0, max: 10 }, enabledByDefault: false, suppliedBy: 'x' }).kind, 'duration');
  assert.equal(parameter({ id: 'c', label: 'C', kind: 'choice', allowedChoices: ['a', 'b'], enabledByDefault: false, suppliedBy: 'x' }).kind, 'choice');
  assert.equal(parameter({ id: 's', label: 'S', kind: 'set', allowedMembers: ['a'], enabledByDefault: false, suppliedBy: 'x' }).kind, 'set');
});

test('the bundled validator agrees with the schema on a good and a bad case', () => {
  const good = analytics(spec());
  assert.deepEqual(errors(good), []);
  const bad = JSON.parse(JSON.stringify(good));
  delete bad.parameters[0].allowedRange;
  assert.ok(errors(bad).length > 0);
  const bad2 = JSON.parse(JSON.stringify(good));
  bad2.parameters[0].enabledByDefault = true;
  assert.ok(errors(bad2).length > 0);
});

test('a quantity parameter with a missing unit on the input side is not accepted', () => {
  const doc = JSON.parse(JSON.stringify(analytics(spec())));
  delete doc.inputs[0].units;
  assert.ok(errors(doc).length > 0);
});
