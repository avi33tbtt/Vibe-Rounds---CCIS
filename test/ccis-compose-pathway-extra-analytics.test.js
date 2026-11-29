// Row ECO-E12c2: composePathway takes extraAnalytics. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { composePathway } from '../ccis-compose-pathway.js';

const ex = (id, requirement = 'optional', range = '^0.1.0', version = '0.1.0') => ({ ref: { id, range, type: 'analytics-package' }, requirement, version });
const ana = (id, requirement = 'optional') => ({ ref: { id, range: '^0.1.0', type: 'analytics-package' }, requirement });
const src = (id, ids) => ({ manifest: { id, type: 'pathway', version: '0.1.0', references: ids.map((r) => ({ id: r, type: 'analytics-package', version: '0.1.0' })) }, elements: [], ...(ids.length ? { analytics: ids.map((i) => ana(i)) } : {}) });
const group = { manifest: { id: 'g', type: 'element-group', version: '0.1.0' }, members: [], sharedConcepts: [] };
const base = (over = {}) => ({
  manifest: { id: 'demo.c', name: 'Demo', version: '0.1.0', publisher: { name: 'Synthetic test publisher' }, standardVersion: '0.2.0' },
  scope: 'Demo.', intendedUse: 'Descriptive only.', exclusions: ['None.'],
  stages: [{ id: 's', label: 'S', kind: 'report', entry: ['a'], exit: ['b'] }], group, pathways: [src('p.a', ['x.two']), src('p.b', ['x.four'])], elements: [], ...over,
});

test('1 an extra analytic is added and the output stays sorted by id', () => {
  const r = composePathway(base({ extraAnalytics: [ex('x.three')] }));
  assert.deepEqual(r.pathway.analytics.map((a) => a.ref.id), ['x.four', 'x.three', 'x.two']);
  assert.deepEqual(r.pathway.manifest.references.slice(3).map((x) => x.id), ['x.four', 'x.three', 'x.two']);
});

test('2 an extra equal to a carried one is one entry', () => {
  const r = composePathway(base({ extraAnalytics: [ex('x.two')] }));
  assert.deepEqual(r.pathway.analytics.map((a) => a.ref.id), ['x.four', 'x.two']);
});

test('3 a different range for the same id is a blocker', () => {
  const r = composePathway(base({ extraAnalytics: [ex('x.two', 'optional', '^0.2.0')] }));
  assert.equal(r.ok, false);
  assert.deepEqual(r.blockers.map((b) => b.status), ['analytics-conflict']);
});

test('4 the stricter requirement wins with a note', () => {
  const r = composePathway(base({ extraAnalytics: [ex('x.two', 'required')] }));
  assert.equal(r.pathway.analytics.find((a) => a.ref.id === 'x.two').requirement, 'required');
  assert.equal(r.notes.length, 1);
});

test('5 each invalid shape is a blocker', () => {
  const bad = [ex('x.n', 'maybe'), { ...ex('x.n'), version: '' }, { requirement: 'optional', version: '1' }, { ref: { id: 'x.n' }, requirement: 'optional', version: '1' }, 'text', null];
  for (const b of bad) assert.deepEqual(composePathway(base({ extraAnalytics: [b] })).blockers?.map((x) => x.status), ['analytics-extra-invalid']);
  assert.deepEqual(composePathway(base({ extraAnalytics: 'x' })).blockers?.map((x) => x.status), ['analytics-extra-invalid']);
});

test('6 absent or empty extraAnalytics gives the same bytes', () => {
  const a = composePathway(base());
  assert.equal(composePathway(base({ extraAnalytics: [] })).bytes, a.bytes);
  assert.equal(composePathway(base({ extraAnalytics: undefined })).bytes, a.bytes);
});

test('7 the version is only in the reference, not in the analytics entry', () => {
  const r = composePathway(base({ extraAnalytics: [ex('x.three', 'optional', '^0.1.0', '0.1.7')] }));
  assert.deepEqual(r.pathway.analytics.find((a) => a.ref.id === 'x.three'), ana('x.three'));
  assert.equal(r.pathway.manifest.references.find((x) => x.id === 'x.three').version, '0.1.7');
});

test('8 the input is not changed', () => {
  const input = base({ extraAnalytics: [ex('x.three', 'required')] });
  const before = JSON.stringify(input);
  composePathway(input);
  assert.equal(JSON.stringify(input), before);
});
