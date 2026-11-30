import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filterByValidatedScope } from '../ccis-catalogue-filter.js';

// Prototype. Synthetic data only. Not for clinical use. Row 5.2d1.
const val = (population, setting) => ({ manifest: { validation: { version: '0.1.0', population, setting, intendedUse: 'documentation' } } });
const mk = () => {
  const files = {
    'a.json': JSON.stringify(val('adults', 'clinic')),
    'b.json': JSON.stringify(val('adults', 'ward')),
    'c.json': JSON.stringify(val('children', 'clinic')),
    'd.json': JSON.stringify({ manifest: { status: 'draft' } }),
    'e.json': '{not json',
  };
  const entries = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ type: 'pathway', id, version: '0.1.0', path: `${id}.json` }));
  return { index: { entries }, files };
};
const ids = (r) => r.entries.map((e) => e.id);

test('1: population alone, in index order; two unreadable counted', () => {
  const r = filterByValidatedScope({ market: mk(), filters: { population: 'adults' } });
  assert.deepEqual(ids(r), ['a', 'b']);
  assert.equal(r.unmatchedFacet, 2);
});

test('2: setting alone', () => {
  assert.deepEqual(ids(filterByValidatedScope({ market: mk(), filters: { setting: 'clinic' } })), ['a', 'c']);
});

test('3: both filters mean AND', () => {
  const r = filterByValidatedScope({ market: mk(), filters: { population: 'adults', setting: 'ward' } });
  assert.deepEqual(ids(r), ['b']);
});

test('4: exact text only: case and spacing differences do not match', () => {
  assert.deepEqual(filterByValidatedScope({ market: mk(), filters: { population: 'Adults' } }).entries, []);
  assert.deepEqual(filterByValidatedScope({ market: mk(), filters: { setting: 'clinic ' } }).entries, []);
});

test('5: an artefact without a validation block is counted, never matched', () => {
  const r = filterByValidatedScope({ market: mk(), filters: { population: 'zzz' } });
  assert.deepEqual(r.entries, []);
  assert.equal(r.unmatchedFacet, 2);
  assert.equal(r.entries.some((e) => e.id === 'd'), false);
});

test('6: unreadable JSON and missing file text do not throw and are counted', () => {
  const m = mk();
  delete m.files['a.json'];
  const r = filterByValidatedScope({ market: m, filters: { setting: 'clinic' } });
  assert.deepEqual(ids(r), ['c']);
  assert.equal(r.unmatchedFacet, 3);
});

test('7: refusals 005 to 007; no filters returns the entries unchanged; entries narrows the list', () => {
  assert.equal(filterByValidatedScope({ market: mk(), filters: { intendedUse: 'x' } }).code, 'CAT-F-005');
  assert.equal(filterByValidatedScope({ market: mk(), filters: { population: '' } }).code, 'CAT-F-005');
  assert.equal(filterByValidatedScope({ market: { index: {} }, filters: {} }).code, 'CAT-F-006');
  assert.equal(filterByValidatedScope({ market: mk(), entries: 'x', filters: {} }).code, 'CAT-F-007');
  assert.equal(filterByValidatedScope({ market: mk() }).entries.length, 5);
  const m = mk();
  assert.deepEqual(ids(filterByValidatedScope({ market: m, entries: m.index.entries.slice(1, 3), filters: { population: 'adults' } })), ['b']);
});

test('8: identical bytes on repeat and input unchanged', () => {
  const m = mk();
  const before = JSON.stringify(m);
  const a = JSON.stringify(filterByValidatedScope({ market: m, filters: { population: 'adults', setting: 'clinic' } }));
  const b = JSON.stringify(filterByValidatedScope({ market: m, filters: { population: 'adults', setting: 'clinic' } }));
  assert.equal(a, b);
  assert.equal(JSON.stringify(m), before);
});
