import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { filterCatalogue } from '../ccis-catalogue-filter.js';

// Prototype. Synthetic data only. Not for clinical use. Row 5.2d.
const ref = (type, id) => ({ type, id, version: '0.1.0' });
const E = (type, id, over = {}) => ({ type, id, version: '0.1.0', status: 'draft', provides: [], requires: [], references: [], ...over });
const mk = () => ({ entries: [
  E('pathway', 'p1', { references: [ref('contextual-element', 'el1'), ref('analytics-package', 'an1')] }),
  E('contextual-element', 'el1', { provides: ['a.x', 'a.y'] }),
  E('contextual-element', 'el2', { provides: ['a.x'], status: 'reviewed' }),
  E('analytics-package', 'an1', { requires: ['a.x'], status: 'validated' }),
  E('analytics-package', 'an2', { requires: undefined, provides: undefined }),
  E('element-group', 'g1', { status: 'deprecated', provides: ['b.z'], requires: ['b.z'] }),
] });
const ids = (r) => r.entries.map((e) => e.id);

test('1: each filter alone, in index order', () => {
  assert.deepEqual(ids(filterCatalogue({ index: mk(), filters: { type: 'contextual-element' } })), ['el1', 'el2']);
  assert.deepEqual(ids(filterCatalogue({ index: mk(), filters: { status: 'reviewed' } })), ['el2']);
  assert.deepEqual(ids(filterCatalogue({ index: mk(), filters: { concept: 'a.x' } })), ['el1', 'el2', 'an1']);
  assert.deepEqual(ids(filterCatalogue({ index: mk(), filters: { requiredData: 'a.x' } })), ['an1']);
  assert.deepEqual(ids(filterCatalogue({ index: mk(), filters: { inPathway: 'p1@0.1.0' } })), ['el1', 'an1']);
});

test('2: two filters combine with AND', () => {
  const r = filterCatalogue({ index: mk(), filters: { concept: 'a.x', status: 'draft' } });
  assert.deepEqual(ids(r), ['el1']);
  assert.equal(r.ok, true);
});

test('3: empty or absent filters return every entry', () => {
  assert.equal(filterCatalogue({ index: mk(), filters: {} }).entries.length, 6);
  const r = filterCatalogue({ index: mk() });
  assert.equal(r.entries.length, 6);
  assert.equal(r.unmatchedFacet, 0);
});

test('4: an entry with no value for the facet is left out and counted, never matched', () => {
  const idx = mk();
  const r = filterCatalogue({ index: idx, filters: { requiredData: 'a.x' } });
  assert.equal(r.entries.some((e) => e.id === 'an2'), false);
  assert.equal(r.unmatchedFacet, 1);
  const c = filterCatalogue({ index: idx, filters: { concept: 'zzz' } });
  assert.deepEqual(c.entries, []);
  assert.equal(c.unmatchedFacet, 1);
});

test('5: unknown key and non-object filters are refused, not ignored', () => {
  assert.deepEqual(filterCatalogue({ index: mk(), filters: { population: 'adult' } }).code, 'CAT-F-002');
  assert.equal(filterCatalogue({ index: mk(), filters: null }).code, 'CAT-F-001');
  assert.equal(filterCatalogue({ index: mk(), filters: [] }).code, 'CAT-F-001');
});

test('6: wrong value type or value outside the lists is refused; so is a bad index', () => {
  assert.equal(filterCatalogue({ index: mk(), filters: { type: 'device' } }).code, 'CAT-F-003');
  assert.equal(filterCatalogue({ index: mk(), filters: { status: 'approved' } }).code, 'CAT-F-003');
  assert.equal(filterCatalogue({ index: mk(), filters: { concept: 5 } }).code, 'CAT-F-003');
  assert.equal(filterCatalogue({ index: {}, filters: {} }).code, 'CAT-F-004');
  assert.equal(filterCatalogue({}).code, 'CAT-F-004');
});

test('7: a pathway that is not in the index gives an empty list and names it', () => {
  const r = filterCatalogue({ index: mk(), filters: { inPathway: 'nope@1.0.0' } });
  assert.equal(r.ok, true);
  assert.deepEqual(r.entries, []);
  assert.equal(r.unmatchedFacet, 0);
  assert.match(r.sentence, /nope@1\.0\.0/);
});

test('8: same input gives identical bytes and the input is unchanged; real ecosystem index', () => {
  const idx = mk();
  const before = JSON.stringify(idx);
  const a = JSON.stringify(filterCatalogue({ index: idx, filters: { type: 'analytics-package', status: 'validated' } }));
  const b = JSON.stringify(filterCatalogue({ index: idx, filters: { type: 'analytics-package', status: 'validated' } }));
  assert.equal(a, b);
  assert.equal(JSON.stringify(idx), before);
  const real = JSON.parse(readFileSync('market-ecosystem/index.json', 'utf8'));
  assert.equal(filterCatalogue({ index: real, filters: { type: 'pathway' } }).entries.length, 4);
  assert.equal(filterCatalogue({ index: real, filters: { inPathway: 'dm@0.1.0' } }).entries.length, 11);
});
