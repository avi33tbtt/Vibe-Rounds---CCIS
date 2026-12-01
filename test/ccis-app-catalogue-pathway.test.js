import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analyticsForPathway } from '../ccis-app-catalogue.js';
import { OUTCOMES } from '../ccis-compat.js';

// Prototype. Synthetic data only. Not for clinical use. Ecosystem row E2 (ED-131, ED-132).
const clone = (x) => JSON.parse(JSON.stringify(x));
const deepFreeze = (o) => { if (o && typeof o === 'object') { Object.values(o).forEach(deepFreeze); Object.freeze(o); } return o; };
const idx = JSON.parse(readFileSync('market/index.json', 'utf8'));
const files = Object.fromEntries(idx.entries.map((e) => [e.path, readFileSync(`market/${e.path}`, 'utf8')]));
const KEY = 'snake.documentation-path@0.1.0';
const EL = 'snake.envenomation-timing';
// Concepts of snake-interval 0.1.1, read by hand from its inputs (element + kebab field).
const conceptsOf = (id, v) => JSON.parse(files[idx.entries.find((e) => e.id === id && e.version === v).path]).inputs.map((i) => `${i.element}.${i.field.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())}`);
const ALL = [...new Set([...conceptsOf('snake.bite-to-antivenom-interval', '0.1.1'), ...conceptsOf('snake.clotting-documentation-completeness', '0.1.1')])].sort();
const mk = (over = {}) => {
  const index = clone(idx);
  index.entries.find((e) => e.id === EL).provides = over.provides ?? ALL;
  if (over.mutate) over.mutate(index);
  return { index, files: { ...files, ...(over.files ?? {}) } };
};
const row = (r, id) => r.rows.find((x) => x.id === id);

test('1: all input concepts provided by the member element: fits, listed as the pathway lists it', () => {
  const r = analyticsForPathway({ market: mk(), pathwayKey: KEY });
  assert.equal(r.ok, true);
  assert.deepEqual(r.concepts, ALL);
  const x = row(r, 'snake.bite-to-antivenom-interval');
  assert.equal(x.filter, 'fits');
  assert.equal(x.listed, 'optional');
  assert.deepEqual(x.missing, []);
  assert.ok(Object.hasOwn(OUTCOMES, x.staticOutcome));
});

test('2: one input concept not provided: partial, and missing names it', () => {
  const dropped = conceptsOf('snake.bite-to-antivenom-interval', '0.1.1')[0];
  const r = analyticsForPathway({ market: mk({ provides: ALL.filter((c) => c !== dropped) }), pathwayKey: KEY });
  const x = row(r, 'snake.bite-to-antivenom-interval');
  assert.equal(x.filter, 'partial');
  assert.deepEqual(x.missing, [dropped]);
});

test('3: a package on another element: no-overlap; not listed by the pathway but still gets a static outcome', () => {
  const doc = JSON.parse(files[idx.entries.find((e) => e.id === 'snake.bite-to-antivenom-interval' && e.version === '0.1.1').path]);
  doc.manifest.id = 'other.package'; doc.inputs.forEach((i) => { i.element = 'other.element'; });
  const entry = { ...clone(idx.entries.find((e) => e.id === 'snake.bite-to-antivenom-interval' && e.version === '0.1.1')), id: 'other.package', path: 'artefacts/other.package/0.1.1.json' };
  const m = mk({ mutate: (i) => i.entries.push(entry), files: { [entry.path]: JSON.stringify(doc) } });
  const r = analyticsForPathway({ market: m, pathwayKey: KEY });
  const x = row(r, 'other.package');
  assert.equal(x.filter, 'no-overlap');
  assert.equal(x.listed, null);
  assert.ok(Object.hasOwn(OUTCOMES, x.staticOutcome), x.staticOutcome);
});

test('4: frozen input is not mutated and the result is byte-stable', () => {
  const m = deepFreeze(mk());
  const a = JSON.stringify(analyticsForPathway({ market: m, pathwayKey: KEY }));
  assert.equal(a, JSON.stringify(analyticsForPathway({ market: m, pathwayKey: KEY })));
});

test('5: two versions of one id give one row, the highest', () => {
  const r = analyticsForPathway({ market: mk(), pathwayKey: KEY });
  assert.equal(r.rows.filter((x) => x.id === 'snake.bite-to-antivenom-interval').length, 1);
  assert.equal(row(r, 'snake.bite-to-antivenom-interval').version, '0.1.1');
});

test('6: a withdrawn package gets no row', () => {
  const m = mk({ mutate: (i) => i.entries.filter((e) => e.id === 'snake.clotting-documentation-completeness').forEach((e) => { e.status = 'withdrawn'; }) });
  const r = analyticsForPathway({ market: m, pathwayKey: KEY });
  assert.deepEqual(r.rows.map((x) => x.id), ['snake.bite-to-antivenom-interval']);
});

test('7: the three fixed sentences', () => {
  assert.deepEqual(analyticsForPathway({ market: null, pathwayKey: KEY }), { ok: false, sentence: 'Load a shared library first.' });
  assert.deepEqual(analyticsForPathway({ market: mk() }), { ok: false, sentence: 'Choose a pathway first.' });
  assert.deepEqual(analyticsForPathway({ market: mk(), pathwayKey: 'nope@1.0.0' }), { ok: false, sentence: 'The chosen pathway is not in the shared library.' });
});

test('8: the real market (elements without declared concepts) shows no-overlap; no row has policy or mayRun; blocked list equals the import report', () => {
  const r = analyticsForPathway({ market: { index: idx, files }, pathwayKey: KEY });
  assert.deepEqual(r.concepts, []);
  for (const x of r.rows) { assert.equal(x.filter, 'no-overlap'); assert.equal('policy' in x, false); assert.equal('mayRun' in x, false); }
  assert.match(readFileSync('ccis-app-import-report.js', 'utf8'), /const BLOCKED = \['rejected', 'withdrawn'\];/);
});
