// Row 4.5g.1a: the results model trims float noise in the displayed number only. Synthetic data only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resultsModel } from '../ccis-app-results.js';

const rec = (value) => ({ ok: true, record: { status: 'completed', results: [{ 'x-analytic': 'a', outputId: 'o', kind: 'value', value }] }, skipped: [] });
const shown = (value) => resultsModel(rec(value)).groups[0].items[0].display;

test('float noise is trimmed: 90.07999999999998 mg/dL shows 90.08 mg/dL', () => {
  assert.equal(shown({ amount: 90.07999999999998, unit: 'mg/dL' }), '90.08 mg/dL');
});
test('0.1 + 0.2 shows 0.3; 90, 1.5 and 0 are unchanged and zero is a shown value', () => {
  assert.equal(shown({ amount: 0.1 + 0.2, unit: 'min' }), '0.3 min');
  assert.equal(shown({ amount: 90, unit: 'min' }), '90 min');
  assert.equal(shown({ amount: 1.5, unit: '1' }), '1.5');
  assert.equal(shown({ amount: 0, unit: 'min' }), '0 min');
});
test('a string amount is shown unchanged; a null amount still shows No value.', () => {
  assert.equal(shown({ amount: '90.07999999999998', unit: 'mg/dL' }), '90.07999999999998 mg/dL');
  assert.equal(shown({ amount: null, unit: 'mg/dL' }), 'No value.');
});
test('the input is not changed and the stored amount keeps its noise', () => {
  const input = rec({ amount: 90.07999999999998, unit: 'mg/dL' });
  const before = JSON.stringify(input);
  resultsModel(input);
  assert.equal(JSON.stringify(input), before);
  assert.equal(input.record.results[0].value.amount, 90.07999999999998);
});
