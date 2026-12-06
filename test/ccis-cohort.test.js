// Row 5.5a: cohort definition and three-valued evaluator. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { evaluateCohort, CO_REFUSALS } from '../ccis-cohort.js';

const rec = (id, code, o = {}) => ({ id, concept: { codes: [{ system: 'local', code }] }, ...o });
const ctx = (...observations) => ({ contextForm: 'ccis-context/1', observations });
const def = (tests, combine = 'all') => ({ id: 'd1', version: '0.1.0', combine, criteria: tests.map((t, i) => ({ id: `k${i + 1}`, concept: `c${i + 1}`, test: t })) });
const one = (definition, context) => evaluateCohort({ definition, subjects: [{ key: 'S-001', context }] }).results[0];
const P = (n) => rec(`r${n}`, `c${n}`, { value: 1, kind: 'integer' });

test('5.5a: truth table for all and any over true, false and indeterminate', () => {
  const t = ctx(P(1), rec('r2', 'c2', { state: 'explicitly-negative' }));
  // k1 present: true. k2 present: false (known different state). k3 present: indeterminate (no record).
  assert.equal(one(def(['present', 'present']), t).state, 'not-eligible');
  assert.equal(one(def(['present', 'present'], 'any'), t).state, 'eligible');
  assert.equal(one(def(['present', 'present', 'present']), t).state, 'not-eligible');
  assert.equal(one(def(['present', 'explicitly-negative', 'present']), t).state, 'indeterminate');
  assert.equal(one(def(['present', 'explicitly-negative']), t).state, 'eligible');
  assert.equal(one(def(['absent', 'absent', 'present'], 'any'), ctx(P(1), rec('r2', 'c2', { state: 'absent' }))).state, 'eligible');
  assert.equal(one(def(['absent', 'present'], 'any'), ctx()).state, 'indeterminate');
});

test('5.5a: an absent record is indeterminate, never false; unknown and not-collected too', () => {
  assert.equal(one(def(['present']), ctx()).reasons[0].state, 'indeterminate');
  for (const s of ['unknown', 'not-collected']) assert.equal(one(def(['present']), ctx(rec('r1', 'c1', { state: s }))).state, 'indeterminate');
});

test('5.5a: entered-in-error records are ignored', () => {
  const r = one(def(['present']), ctx(rec('r1', 'c1', { status: 'entered-in-error', value: 1 }), rec('r2', 'c1', { state: 'entered-in-error' })));
  assert.deepEqual([r.state, r.reasons[0].refs], ['indeterminate', []]);
});

test('5.5a: two disagreeing records are indeterminate; two agreeing records are not', () => {
  assert.equal(one(def(['present']), ctx(P(1), rec('r9', 'c1', { state: 'explicitly-negative' }))).state, 'indeterminate');
  const r = one(def(['present']), ctx(P(1), rec('r0', 'c1', { value: 2 })));
  assert.deepEqual([r.state, r.reasons[0].refs], ['eligible', ['r0', 'r1']]);
});

test('5.5a: refusals CO-001 (definition) and CO-002 (subject), hostile strings never echoed', () => {
  const h = '<script>SECRET</script>';
  const bad = [null, { ...def(['present']), id: h }, { ...def(['present']), id: undefined }, { ...def(['present']), criteria: [{ id: undefined, concept: 'c1', test: 'present' }] }, { ...def(['present']), combine: 'some' }, { ...def([]), criteria: [] }, def(Array(9).fill('present'))];
  for (const d of bad) assert.deepEqual(evaluateCohort({ definition: d, subjects: [] }), { ok: false, code: 'CO-001' });
  for (const s of [[{ key: h, context: { contextForm: 'x' } }], [{ key: '', context: ctx() }], [{ key: 'a', context: ctx() }, { key: 'a', context: ctx() }], null]) {
    const r = evaluateCohort({ definition: def(['present']), subjects: s });
    assert.deepEqual(r, { ok: false, code: 'CO-002' });
    assert.ok(!JSON.stringify(r).includes('SECRET'));
  }
  assert.equal(Object.keys(CO_REFUSALS).length, 2);
});

test('5.5a: a numeric or comparison test is refused', () => {
  const d = def(['present']);
  for (const t of ['>=90', { gt: 90 }, 'greater-than', 90]) assert.equal(evaluateCohort({ definition: { ...d, criteria: [{ ...d.criteria[0], test: t }] }, subjects: [] }).code, 'CO-001');
});

test('5.5a: results are sorted by key, hold ids only, and never a record value', () => {
  const r = evaluateCohort({ definition: def(['present']), subjects: [{ key: 'S-002', context: ctx(rec('r1', 'c1', { value: 987654 })) }, { key: 'S-001', context: ctx() }] });
  assert.deepEqual(r.results.map((x) => x.subject), ['S-001', 'S-002']);
  assert.ok(!JSON.stringify(r).includes('987654'));
});

test('5.5a: byte-identical runs, input unchanged, purity scan', () => {
  const input = { definition: def(['present', 'absent']), subjects: [{ key: 'S-001', context: ctx(P(1)) }] };
  const before = JSON.stringify(input);
  assert.equal(JSON.stringify(evaluateCohort(input)), JSON.stringify(evaluateCohort(input)));
  assert.equal(JSON.stringify(input), before);
  const src = readFileSync(new URL('../ccis-cohort.js', import.meta.url), 'utf8').replace(/^\/\/.*$/gm, '');
  assert.ok(!/\bfetch\s*\(|localStorage|sessionStorage|indexedDB|Date\.now|new Date|Math\.random|setTimeout|\beval\b|new Function|\bimport\b/.test(src));
});
