// Row 5.3a1: node coverage checks are wired behind options.nodeCoverage === true (off by default). Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { validateArtefact } from '../ccis-validator.js';

const dir = new URL('../ccis/examples/snake/', import.meta.url);
const read = (f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8'));
const known = readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map(read);
const snake = read('snake-documentation.pathway.json');
const clone = (x) => JSON.parse(JSON.stringify(x));
const run = (doc, extra = {}) => validateArtefact(doc, { known, ...extra });
const ids = (r) => r.diagnostics.map((d) => d.ruleId);
const cov = (r) => r.diagnostics.filter((d) => d.ruleId === 'CCIS-V5-054' || d.ruleId === 'CCIS-V5-055');

// A clone whose nodes route every missing state of every non-first input.
const routed = () => {
  const d = clone(snake);
  for (const n of d.nodes) {
    n.inputs.slice(1).forEach((inp) => {
      for (const s of ['absent', 'unknown', 'not-collected', 'conflicting']) {
        if (!n.outcomes.some((o) => o.when.some((w) => w.input === inp.key && w.is === s))) {
          n.outcomes.push({ id: `x-${inp.key}-${s}`, kind: 'missing-data', when: [{ input: inp.key, is: s }], next: n.outcomes[0].next });
        }
      }
    });
  }
  return d;
};

test('1 the default run has no V5-054 or V5-055', () => assert.deepEqual(cov(run(snake)), []));
test('2 nodeCoverage true gives exactly the 3 known V5-054 warnings', () => {
  const c = cov(run(snake, { nodeCoverage: true }));
  assert.deepEqual(c.map((d) => d.ruleId), ['CCIS-V5-054', 'CCIS-V5-054', 'CCIS-V5-054']);
  assert.ok(c.every((d) => d.severity === 'warning'));
  const m = c.map((d) => d.message).join(' ');
  for (const k of ['readTime', 'result', 'startTime']) assert.ok(m.includes(`"${k}"`), k);
});
test('3 a clone with the missing states routed gives none', () => assert.deepEqual(cov(run(routed(), { nodeCoverage: true })), []));
test('4 a non-pathway kind with the option set gives none', () => {
  const el = read('snake-envenomation.element.json');
  assert.deepEqual(cov(run(el, { nodeCoverage: true })), []);
});
test('5 a value that is not true behaves as off', () => {
  for (const v of ['yes', 1, {}, 'true']) assert.deepEqual(cov(run(snake, { nodeCoverage: v })), []);
});
test('6 an error elsewhere still reports with the option on', () => {
  const d = clone(snake);
  d.nodes[0].outcomes[0].next.stage = 'no-such-stage';
  assert.ok(ids(run(d, { nodeCoverage: true })).includes('CCIS-V5-001'));
});
test('7 the default output is byte-identical with or without the option key', () => {
  assert.equal(JSON.stringify(run(snake)), JSON.stringify(run(snake, { nodeCoverage: false })));
  assert.equal(JSON.stringify(run(snake)), JSON.stringify(run(snake, { nodeCoverage: undefined })));
});
test('8 two runs with the option are byte-identical and the input is unchanged', () => {
  const before = JSON.stringify(snake);
  assert.equal(JSON.stringify(run(snake, { nodeCoverage: true })), JSON.stringify(run(snake, { nodeCoverage: true })));
  assert.equal(JSON.stringify(snake), before);
});
