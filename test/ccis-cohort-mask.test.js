// Row 5.6a: small-cell masking. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { maskCounts, CM_REFUSALS, DEFAULT_THRESHOLD } from '../ccis-cohort-mask.js';

const MASKED = { masked: true };
const def = { id: 'd1', version: '0.1.0' };
const man = (counts, byReason = []) => ({ definition: def, counts: { total: counts.reduce((a, b) => a + b, 0), eligible: counts[0], notEligible: counts[1], indeterminate: counts[2] }, byReason });
const reason = (c, f, i, t) => [['false', f], ['indeterminate', i], ['true', t]].map(([state, count]) => ({ criterion: c, state, count }));
const fixture = JSON.parse(readFileSync(new URL('../ccis/fixtures/cohort/expected.json', import.meta.url), 'utf8')).manifest;

test('5.6a: 3 and 2 are masked, 5 and 0 are shown, and the default threshold is 5', () => {
  const r = maskCounts({ manifest: man([3, 2, 0]) });
  assert.equal(DEFAULT_THRESHOLD, 5);
  assert.equal(r.masking.threshold, 5);
  assert.deepEqual([r.counts.eligible, r.counts.notEligible, r.counts.indeterminate, r.counts.total], [MASKED, MASKED, 0, 5]);
  const s = maskCounts({ manifest: man([5, 3, 2]) });
  assert.deepEqual([s.counts.eligible, s.counts.notEligible, s.counts.indeterminate], [5, MASKED, MASKED]);
});

test('5.6a: complementary suppression masks the next smallest cell when one cell is masked and the total is shown', () => {
  const r = maskCounts({ manifest: man([3, 7, 40]) });
  assert.deepEqual([r.counts.eligible, r.counts.notEligible, r.counts.indeterminate, r.counts.total], [MASKED, MASKED, 40, 50]);
  const two = maskCounts({ manifest: man([3, 2, 40]) });
  assert.deepEqual([two.counts.eligible, two.counts.notEligible, two.counts.indeterminate], [MASKED, MASKED, 40]);
});

test('5.6a: in the 30-subject fixture no group has exactly one masked cell, and no masked cell shows a number', () => {
  const r = maskCounts({ manifest: fixture });
  assert.equal(r.ok, true);
  const top = [r.counts.eligible, r.counts.notEligible, r.counts.indeterminate].filter((x) => typeof x === 'object');
  assert.notEqual(top.length, 1);
  for (const c of ['k1', 'k2', 'k3']) {
    const cells = r.byReason.filter((x) => x.criterion === c).map((x) => x.count);
    assert.notEqual(cells.filter((x) => typeof x === 'object').length, 1, c);
  }
  for (const x of [...r.byReason.map((y) => y.count), r.counts.eligible]) assert.ok(typeof x === 'number' || JSON.stringify(x) === '{"masked":true}');
});

test('5.6a: a total below the threshold is masked and no complementary mask is added', () => {
  const r = maskCounts({ manifest: man([4, 0, 0]) });
  assert.deepEqual([r.counts.total, r.counts.eligible, r.counts.notEligible, r.counts.indeterminate], [MASKED, MASKED, 0, 0]);
});

test('5.6a: a threshold below 2 or not a whole number is CM-001; a custom threshold of 2 masks only 1', () => {
  for (const t of [1, 0, -3, 2.5, '5', null]) assert.deepEqual(maskCounts({ manifest: man([3, 3, 3]), threshold: t }), { ok: false, code: 'CM-001' });
  const r = maskCounts({ manifest: man([1, 2, 30]), threshold: 2 });
  assert.deepEqual([r.counts.eligible, r.counts.notEligible], [MASKED, MASKED]);
  assert.equal(r.counts.indeterminate, 30);
});

test('5.6a: an unreadable manifest is CM-002 and never echoed; the output holds no subject key', () => {
  const h = '<script>SECRET</script>';
  for (const m of [null, { ...man([6, 6, 6]), definition: { id: h, version: '1' } }, { ...man([6, 6, 6]), definition: { version: '1' } }, { ...man([6, 6, 6]), byReason: [{ criterion: h, state: 'true', count: 6 }] }, man([6, 6, -1])]) {
    const r = maskCounts({ manifest: m });
    assert.deepEqual(r, { ok: false, code: 'CM-002' });
    assert.ok(!JSON.stringify(r).includes('SECRET'));
  }
  assert.ok(!/S-0\d\d/.test(JSON.stringify(maskCounts({ manifest: fixture }))));
  assert.equal(Object.keys(CM_REFUSALS).length, 2);
});

test('5.6a: the masking flag is always present, even when nothing is masked', () => {
  const r = maskCounts({ manifest: man([10, 10, 10]) });
  assert.deepEqual(r.masking, { threshold: 5, applied: true });
  assert.deepEqual([r.counts.eligible, r.counts.total], [10, 30]);
});

test('5.6a: byte-identical runs, input unchanged, purity scan', () => {
  const input = { manifest: fixture, threshold: 5 };
  const before = JSON.stringify(input);
  assert.equal(JSON.stringify(maskCounts(input)), JSON.stringify(maskCounts(input)));
  assert.equal(JSON.stringify(input), before);
  const src = readFileSync(new URL('../ccis-cohort-mask.js', import.meta.url), 'utf8').replace(/^\/\/.*$/gm, '');
  assert.ok(!/\bfetch\s*\(|localStorage|sessionStorage|indexedDB|Date\.now|new Date|Math\.random|setTimeout|\beval\b|new Function|\bimport\b/.test(src));
});
