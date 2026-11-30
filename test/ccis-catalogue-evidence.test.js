import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filterByEvidence } from '../ccis-catalogue-filter.js';

// Prototype. Synthetic data only. Not for clinical use. Row 5.2d3a.
// Hand count: a draft; v1 validated with a matching block (credited); v2 validated with a block naming 1.0.0 (failed); c unreadable file.
const val = (version) => JSON.stringify({ manifest: { validation: { version, population: 'p', setting: 's', intendedUse: 'u' } } });
const mk = () => ({
  index: { entries: [
    { id: 'd', version: '1.0.0', status: 'draft', path: 'd.json' },
    { id: 'v1', version: '1.0.0', status: 'validated', path: 'v1.json' },
    { id: 'v2', version: '2.0.0', status: 'validated', path: 'v2.json' },
    { id: 'c', version: '1.0.0', status: 'validated', path: 'c.json' },
  ] },
  files: { 'd.json': '{}', 'v1.json': val('1.0.0'), 'v2.json': val('1.0.0'), 'c.json': '{not json' },
});
const ids = (r) => r.entries.map((e) => e.id);

test('status filter matches exactly', () => assert.deepEqual(ids(filterByEvidence({ market: mk(), filters: { status: 'draft' } })), ['d']));
test('credited true keeps only the credited claim', () => {
  const r = filterByEvidence({ market: mk(), filters: { credited: true } });
  assert.deepEqual(ids(r), ['v1']); assert.equal(r.unmatchedFacet, 1);
});
test('credited false keeps failed claims, including unreadable', () => {
  const r = filterByEvidence({ market: mk(), filters: { credited: false } });
  assert.deepEqual(ids(r), ['v2', 'c']); assert.equal(r.unmatchedFacet, 1);
});
test('status and credited together', () => assert.deepEqual(ids(filterByEvidence({ market: mk(), filters: { status: 'validated', credited: true } })), ['v1']));
test('unreadable file does not throw', () => assert.equal(filterByEvidence({ market: mk(), filters: { status: 'validated' } }).entries.length, 3));
test('refusals', () => {
  assert.equal(filterByEvidence({ market: mk(), filters: { x: 1 } }).code, 'CAT-F-011');
  assert.equal(filterByEvidence({ market: mk(), filters: { credited: 'yes' } }).code, 'CAT-F-011');
  assert.equal(filterByEvidence({ market: {}, filters: {} }).code, 'CAT-F-012');
});
test('empty filters return the list unchanged', () => assert.equal(filterByEvidence({ market: mk() }).entries.length, 4));
test('byte-identical and input unchanged', () => {
  const m = mk(); const before = JSON.stringify(m);
  const a = JSON.stringify(filterByEvidence({ market: m, filters: { credited: true } }));
  assert.equal(a, JSON.stringify(filterByEvidence({ market: m, filters: { credited: true } })));
  assert.equal(JSON.stringify(m), before);
});
