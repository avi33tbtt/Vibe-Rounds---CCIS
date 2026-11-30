import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { filterByStaticCompat } from '../ccis-catalogue-filter.js';

// Prototype. Synthetic data only. Not for clinical use. Row 5.2d2.
// Fixture: the ecosystem market folder. Hand count: 4 pathways (basic-emr, ckd, dm, dm-ckd); every element each
// one references is in the folder, status is draft (allowed in preview), so each reads "compatible".
const dir = new URL('../market-ecosystem/', import.meta.url);
const index = JSON.parse(readFileSync(new URL('index.json', dir), 'utf8'));
const load = () => { const files = {}; for (const e of index.entries) files[e.path] = readFileSync(new URL(e.path, dir), 'utf8'); return { index: JSON.parse(JSON.stringify(index)), files }; };
const RT = { standardMajors: [0], engine: { version: '0.1.0' }, operatorSet: { name: 'ccis-core-ops', majors: [0] }, limits: { maxSteps: 1000, maxDepth: 24, maxOutputBytes: 65536 }, understoodExtensions: [] };
const run = (over = {}) => filterByStaticCompat({ market: load(), runtime: RT, outcomes: ['compatible'], ...over });
const ids = (r) => r.entries.map((e) => e.id);
const PATHWAYS = ['basic-emr', 'ckd', 'dm', 'dm-ckd'];

test('1: compatible only keeps the four pathways in index order; 18 other entries counted', () => {
  const r = run();
  assert.equal(r.ok, true);
  assert.deepEqual(ids(r), PATHWAYS);
  assert.equal(r.notAssessed, 18);
  assert.deepEqual(r.outcomeById, { 'basic-emr': 'compatible', ckd: 'compatible', dm: 'compatible', 'dm-ckd': 'compatible' });
});

test('2: asking only for incompatible keeps none, and the pathways are not counted as unassessed', () => {
  const r = run({ outcomes: ['incompatible', 'not-eligible'] });
  assert.deepEqual(ids(r), []);
  assert.equal(r.notAssessed, 18);
});

test('3: a pathway whose element file is removed reads incompatible', () => {
  const m = load();
  delete m.files['artefacts/ckd.core/0.1.0.json'];
  const r = filterByStaticCompat({ market: m, runtime: RT, outcomes: ['incompatible'] });
  assert.ok(ids(r).includes('ckd'));
  assert.equal(r.outcomeById.ckd, 'incompatible');
  assert.equal(filterByStaticCompat({ market: m, runtime: RT, outcomes: ['compatible'] }).outcomeById.ckd, undefined);
});

test('4: a given entries list is narrowed, not widened', () => {
  const m = load();
  const r = filterByStaticCompat({ market: m, entries: m.index.entries.filter((e) => e.id === 'dm'), runtime: RT, outcomes: ['compatible'] });
  assert.deepEqual(ids(r), ['dm']);
  assert.equal(r.notAssessed, 0);
});

test('5: unreadable pathway file is counted, no throw', () => {
  const m = load();
  m.files['artefacts/dm/0.1.0.json'] = '{not json';
  const r = filterByStaticCompat({ market: m, runtime: RT, outcomes: ['compatible'] });
  assert.equal(ids(r).includes('dm'), false);
  assert.equal(r.notAssessed, 19);
});

test('6: refusals 008 to 010', () => {
  assert.equal(run({ outcomes: undefined }).code, 'CAT-F-008');
  assert.equal(run({ outcomes: [] }).code, 'CAT-F-008');
  assert.equal(run({ outcomes: ['maybe'] }).code, 'CAT-F-008');
  assert.equal(run({ runtime: undefined }).code, 'CAT-F-009');
  assert.equal(run({ market: { index: {}, files: {} } }).code, 'CAT-F-010');
  assert.equal(run({ entries: 'x' }).code, 'CAT-F-010');
});

test('7: needs-data cannot be asked for (check 4 is never assessed statically)', () => {
  assert.equal(run({ outcomes: ['needs-data'] }).code, 'CAT-F-008');
  assert.equal(run({ outcomes: ['compatible', 'needs-data'] }).code, 'CAT-F-008');
});

test('8: byte-identical runs and the input is unchanged', () => {
  const m = load();
  const before = JSON.stringify(m);
  const a = JSON.stringify(filterByStaticCompat({ market: m, runtime: RT, outcomes: ['compatible'] }));
  const b = JSON.stringify(filterByStaticCompat({ market: m, runtime: RT, outcomes: ['compatible'] }));
  assert.equal(a, b);
  assert.equal(JSON.stringify(m), before);
});
