// Row 5.3a: every decision node input has its missing states routed (CCIS-V5-054, 055). Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nodeCoverageChecks, GRAPH_RULES } from '../ccis-validator-graph.js';

const ALL = ['present', 'absent', 'unknown', 'not-collected', 'explicitly-negative', 'conflicting'];
const when = (input, is) => ({ input, is });
const out = (id, kind, w) => ({ id, kind, when: w, next: { stage: 's' } });
const covering = (key) => ALL.map((s) => out(`${key}-${s}`, s === 'present' ? 'answer' : 'missing-data', [when(key, s)]));
const pathway = (node) => ({ nodes: [node] });
const node = (inputs, outcomes) => ({ id: 'n', inputs: inputs.map((key) => ({ key })), outcomes });
const rows = (d) => nodeCoverageChecks(d).map((x) => [x.ruleId, x.path]);

test('1 a covered second input gives no row', () => {
  assert.deepEqual(rows(pathway(node(['a', 'b'], [...covering('a'), ...covering('b')]))), []);
});
test('2 an uncovered missing state of a second input gives 054 naming input and states', () => {
  const o = [...covering('a'), ...covering('b').filter((x) => !['b-unknown', 'b-conflicting'].includes(x.id))];
  const d = nodeCoverageChecks(pathway(node(['a', 'b'], o)));
  assert.equal(d.length, 1);
  assert.equal(d[0].ruleId, 'CCIS-V5-054');
  assert.equal(d[0].severity, 'warning');
  assert.equal(d[0].path, '/nodes/0/outcomes');
  assert.match(d[0].message, /"b".*"unknown", "conflicting"/);
});
test('3 an uncovered first input is left to V5-005, not 054', () => {
  assert.deepEqual(rows(pathway(node(['a', 'b'], covering('b')))), []);
});
test('4 a node with one input gives no 054', () => {
  assert.deepEqual(rows(pathway(node(['a'], covering('a')))), []);
});
test('5 an answer outcome on absent only gives 055 at its path', () => {
  const o = [...covering('a'), out('bad', 'answer', [when('a', 'absent')])];
  assert.deepEqual(rows(pathway(node(['a'], o))), [['CCIS-V5-055', '/nodes/0/outcomes/6']]);
});
test('6 an answer mixing a value test and absent gives none', () => {
  const o = [...covering('a'), out('mix', 'answer', [when('a', 'present'), when('a', 'absent')])];
  assert.deepEqual(rows(pathway(node(['a'], o))), []);
});
test('7 malformed nodes, inputs, outcomes and documents are skipped without throwing', () => {
  assert.deepEqual(rows({ nodes: [null, 'x', 5, { inputs: [null, 3, { key: 7 }, { key: 'b' }], outcomes: [null, 'y'] }] }).map((r) => r[0]), ['CCIS-V5-054']);
  assert.deepEqual(rows(null), []);
  assert.deepEqual(rows({}), []);
  assert.deepEqual(rows({ nodes: 'no' }), []);
});
test('8 runs are byte-identical, the input is unchanged and the rule table lists its rules', () => {
  const d = pathway(node(['a', 'b'], covering('a')));
  const before = JSON.stringify(d);
  assert.equal(JSON.stringify(nodeCoverageChecks(d)), JSON.stringify(nodeCoverageChecks(d)));
  assert.equal(JSON.stringify(d), before);
  assert.deepEqual(GRAPH_RULES.map((r) => r.ruleId), ['CCIS-V5-054', 'CCIS-V5-055', 'CCIS-V5-056', 'CCIS-V5-057']);
});
