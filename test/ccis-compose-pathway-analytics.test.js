// Row ECO-E12c1: composePathway carries the analytics the source pathways list. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { composePathway } from '../ccis-compose-pathway.js';

const clone = (x) => JSON.parse(JSON.stringify(x));
const ana = (id, requirement = 'optional', range = '^0.1.0') => ({ ref: { id, range, type: 'analytics-package' }, requirement });
const src = (id, list, refs = list.map((a) => a.ref.id)) => ({
  manifest: { id, type: 'pathway', version: '0.1.0', references: refs.map((r) => ({ id: r, type: 'analytics-package', version: '0.1.0' })) },
  elements: [], ...(list.length > 0 ? { analytics: list } : {}),
});
const group = { manifest: { id: 'g', type: 'element-group', version: '0.1.0' }, members: [], sharedConcepts: [] };
const base = (pathways) => ({
  manifest: { id: 'demo.c', name: 'Demo', version: '0.1.0', publisher: { name: 'Synthetic test publisher' }, standardVersion: '0.2.0' },
  scope: 'Demo.', intendedUse: 'Descriptive only.', exclusions: ['None.'],
  stages: [{ id: 's', label: 'S', kind: 'report', entry: ['a'], exit: ['b'] }], group, pathways, elements: [],
});
const A = src('p.a', [ana('x.two'), ana('x.one')]);
const B = src('p.b', [ana('x.one'), ana('x.three')]);

test('1 union of the source analytics, a shared id once, sorted by id', () => {
  const r = composePathway(base([A, B]));
  assert.equal(r.ok, true);
  assert.deepEqual(r.pathway.analytics.map((a) => a.ref.id), ['x.one', 'x.three', 'x.two']);
});

test('2 the stricter requirement wins and a note says so', () => {
  const r = composePathway(base([src('p.a', [ana('x.one', 'optional')]), src('p.b', [ana('x.one', 'required')])]));
  assert.equal(r.pathway.analytics[0].requirement, 'required');
  assert.equal(r.notes.length, 1);
  assert.equal(composePathway(base([src('p.b', [ana('x.one', 'required')]), src('p.a', [ana('x.one', 'optional')])])).pathway.analytics[0].requirement, 'required');
});

test('3 the same id with different ranges is a blocker, never a pick', () => {
  const r = composePathway(base([src('p.a', [ana('x.one', 'optional', '^0.1.0')]), src('p.b', [ana('x.one', 'optional', '^0.2.0')])]));
  assert.equal(r.ok, false);
  assert.deepEqual(r.blockers.map((b) => b.status), ['analytics-conflict']);
});

test('4 an analytic with no version in the source references is a blocker', () => {
  const r = composePathway(base([src('p.a', [ana('x.one')], [])]));
  assert.equal(r.ok, false);
  assert.deepEqual(r.blockers.map((b) => b.status), ['analytics-reference-missing']);
});

test('5 no source lists analytics: no member and no new reference', () => {
  const r = composePathway(base([src('p.a', []), src('p.b', [])]));
  assert.equal(r.ok, true);
  assert.equal('analytics' in r.pathway, false);
  assert.deepEqual(r.pathway.manifest.references.map((x) => x.id), ['g', 'p.a', 'p.b']);
});

test('6 source order does not change the bytes of the analytics or the references after the sources', () => {
  const r1 = composePathway(base([A, B]));
  const r2 = composePathway(base([B, A]));
  assert.deepEqual(r1.pathway.analytics, r2.pathway.analytics);
  assert.deepEqual(r1.pathway.manifest.references.slice(3), r2.pathway.manifest.references.slice(3));
});

test('7 references are typed analytics-package, versioned, sorted, after the group and pathways', () => {
  const r = composePathway(base([A, B]));
  assert.deepEqual(r.pathway.manifest.references.map((x) => [x.id, x.type]), [['g', 'element-group'], ['p.a', 'pathway'], ['p.b', 'pathway'], ['x.one', 'analytics-package'], ['x.three', 'analytics-package'], ['x.two', 'analytics-package']]);
  assert.ok(r.pathway.manifest.references.slice(3).every((x) => x.version === '0.1.0'));
});

test('8 the input is not changed and the output has no number, markup or link in carried text', () => {
  const input = base([A, B]);
  const before = clone(input);
  const r = composePathway(input);
  assert.deepEqual(input, before);
  assert.doesNotMatch(JSON.stringify(r.pathway.analytics), /[<>]|https?:|\d\s*(mg|mmol)/);
});
