// Row 5.3c: the walker follows a bounded loop (stage maxVisits, W-009). Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { importEnvelope } from '../ccis-import.js';
import { walkPathway } from '../ccis-walk.js';

const ex = new URL('../ccis/examples/snake/', import.meta.url);
const fx = new URL('../ccis/fixtures/snake/', import.meta.url);
const read = (u) => JSON.parse(readFileSync(u, 'utf8'));
const clone = (x) => JSON.parse(JSON.stringify(x));
const PATH = read(new URL('snake-documentation.pathway.json', ex));
const index = read(new URL('index.json', fx));
const ctx = (name) => {
  const c = index.cases.find((x) => x.case.startsWith(name));
  const r = importEnvelope(read(new URL(`${c.class}/${c.case}.envelope.json`, fx)), { held: [read(new URL('snake-envenomation.element.json', ex)), PATH] });
  assert.equal(r.ok, true);
  return r.context;
};
const loop = (max) => { const p = clone(PATH); p.transitions.push({ from: 'gap-report', to: 'presentation' }); if (max !== undefined) p.stages[0].maxVisits = max; return p; };
const walk = (c, p) => walkPathway({ pathway: p, context: c });

test('1 an unbounded loop is still W-006', () => assert.equal(walk(ctx('missing-05'), loop()).refusal.id, 'W-006'));
test('2 a loop with maxVisits 1 refuses W-009 on the second entry', () => assert.equal(walk(ctx('missing-05'), loop(1)).refusal.id, 'W-009'));
test('3 maxVisits 3 also refuses W-009 once the context repeats the same way', () => assert.equal(walk(ctx('missing-05'), loop(3)).refusal.id, 'W-009'));
test('4 visit appears for every stage of the bounded cycle in route and trace, and nowhere else', () => {
  const r = walk(ctx('normal-01'), loop(2));
  assert.equal(r.ok, true);
  assert.ok(r.route.filter((x) => x.stage).every((x) => x.visit === 1));
  assert.ok(r.trace.every((x) => x.visit === 1));
  const plain = walk(ctx('normal-01'), clone(PATH));
  assert.ok(plain.route.every((x) => !('visit' in x)));
  assert.ok(plain.trace.every((x) => !('visit' in x)));
});
test('5 a bound on a stage that sits in no cycle changes nothing in the result', () => {
  const a = walk(ctx('normal-01'), clone(PATH));
  const b = clone(PATH); b.stages[0].maxVisits = 2;
  assert.equal(JSON.stringify(walk(ctx('normal-01'), b)), JSON.stringify(a));
  assert.equal(a.ok, true);
});
test('6 a walk that ends on its first pass is never refused, even with maxVisits 1', () => assert.equal(walk(ctx('normal-01'), loop(1)).ok, true));
test('7 an invalid maxVisits is W-001 (schema first)', () => {
  for (const v of [0, 21, 1.5, '2']) assert.equal(walk(ctx('normal-01'), loop(v)).refusal.id, 'W-001', String(v));
});
test('8 two runs are byte-identical and the input is unchanged', () => {
  const c = ctx('normal-01'); const p = loop(2);
  const before = JSON.stringify([c, p]);
  assert.equal(JSON.stringify(walk(c, p)), JSON.stringify(walk(c, p)));
  assert.equal(JSON.stringify([c, p]), before);
});
