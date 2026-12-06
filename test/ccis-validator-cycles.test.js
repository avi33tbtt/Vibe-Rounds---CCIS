// Row 5.3b: bounded cycles (stage maxVisits, CCIS-V5-056, V5-057; V5-007 skips bounded cycles). Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { validateArtefact } from '../ccis-validator.js';
import { cycleChecks } from '../ccis-validator-graph.js';
import { cyclicGroups } from '../ccis-validator-semantic.js';
import { pathway } from '../ccis-sdk-pathway.js';
import { compareRoutes } from '../ccis-compile.js';

const dir = new URL('../ccis/examples/snake/', import.meta.url);
const read = (f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8'));
const known = readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map(read);
const snake = read('snake-documentation.pathway.json');
const clone = (x) => JSON.parse(JSON.stringify(x));
const run = (d) => validateArtefact(d, { known });
const ids = (r) => r.diagnostics.map((x) => x.ruleId);
const loop = () => {
  const d = clone(snake);
  const last = d.stages.find((s) => s.kind === 'report');
  d.transitions.push({ from: last.id, to: d.stages[0].id });
  return { d, first: d.stages[0], last };
};

test('1 an unbounded cycle keeps V5-007 exactly as before', () => {
  const { d } = loop();
  assert.ok(ids(run(d)).includes('CCIS-V5-007'));
  assert.ok(!ids(run(d)).some((x) => x === 'CCIS-V5-056' || x === 'CCIS-V5-057'));
});
test('2 a cycle with a declared bound has no V5-007 and one V5-057 warning', () => {
  const { d, first } = loop(); first.maxVisits = 3;
  const r = run(d);
  assert.ok(!ids(r).includes('CCIS-V5-007'));
  assert.equal(ids(r).filter((x) => x === 'CCIS-V5-057').length, 1);
  assert.ok(!ids(r).includes('CCIS-V5-056'));
});
test('3 maxVisits on a stage outside any cycle gives V5-056 at its path', () => {
  const d = clone(snake); d.stages[0].maxVisits = 2;
  const c = cycleChecks(d);
  assert.deepEqual(c.map((x) => [x.ruleId, x.severity, x.path]), [['CCIS-V5-056', 'error', '/stages/0/maxVisits']]);
  assert.ok(ids(run(d)).includes('CCIS-V5-056'));
});
test('4 the schema refuses 0, 21, 2.5 and a string', () => {
  for (const v of [0, 21, 2.5, '3']) {
    const { d, first } = loop(); first.maxVisits = v;
    assert.equal(run(d).layers.structural.outcome, 'failed', String(v));
  }
});
test('5 two cycles, one bounded: V5-007 still reports the other', () => {
  const d = clone(snake);
  d.stages.push(
    { id: 'a1', label: 'A1', kind: 'information', entry: ['x'], exit: ['x'], maxVisits: 2 }, { id: 'a2', label: 'A2', kind: 'information', entry: ['x'], exit: ['x'] },
    { id: 'b1', label: 'B1', kind: 'information', entry: ['x'], exit: ['x'] }, { id: 'b2', label: 'B2', kind: 'information', entry: ['x'], exit: ['x'] });
  d.transitions.push({ from: 'a1', to: 'a2' }, { from: 'a2', to: 'a1' }, { from: 'b1', to: 'b2' }, { from: 'b2', to: 'b1' });
  assert.deepEqual(cyclicGroups(d.stages, d.transitions), [['a1', 'a2'], ['b1', 'b2']]);
  const sem = validateArtefact(d, { known }).diagnostics.filter((x) => x.ruleId === 'CCIS-V5-007');
  assert.equal(sem.length, 1);
  assert.match(sem[0].message, /"b[12]"/);
  assert.equal(cycleChecks(d).filter((x) => x.ruleId === 'CCIS-V5-057').length, 1);
});
test('6 the SDK and the JSON file give the same pathway, and the SDK refuses a bad bound', () => {
  const { d, first } = loop(); first.maxVisits = 4;
  const r = compareRoutes([{ name: 'json', input: JSON.stringify(d) }, { name: 'code', input: pathway(clone(d)) }]);
  assert.equal(r.identical, true);
  const bad = clone(d); bad.stages[0].maxVisits = 21;
  assert.throws(() => pathway(bad));
});
test('7 malformed stages and transitions are skipped without throwing', () => {
  assert.deepEqual(cycleChecks({ stages: [null, 5, 'x'], transitions: [null, { from: 1 }] }), []);
  assert.deepEqual(cycleChecks(null), []);
  assert.deepEqual(cyclicGroups(null, null), []);
});
test('8 the shipped pathways are unchanged and runs are byte-identical', () => {
  assert.deepEqual(cycleChecks(snake), []);
  const { d, first } = loop(); first.maxVisits = 3;
  const b = JSON.stringify(d);
  assert.equal(JSON.stringify(run(d)), JSON.stringify(run(d)));
  assert.equal(JSON.stringify(d), b);
});
