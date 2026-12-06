// Row 5.4a: the source trace check. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { traceClaims, P_REFUSALS } from '../ccis-pipeline-trace.js';

const TEXT = 'Adults with type 2 diabetes were reviewed. The review interval was 90 days in the sample.';
const base = (claims, extra = {}) => ({ population: 'adults', setting: 'clinic', intendedUse: 'documentation', sources: [{ id: 's1', text: TEXT }], claims, ...extra });
const claim = (o) => ({ id: 'c1', statement: 'Adults were reviewed', source: 's1', start: 0, end: 42, ...o });

test('5.4a: a good claim is traced with a passage copy and confirmed false', () => {
  const r = traceClaims(base([claim()]));
  assert.deepEqual([r.ok, r.label, r.rejected.length, r.traced.length], [true, 'draft', 0, 1]);
  assert.deepEqual([r.traced[0].passage, r.traced[0].confirmed], [TEXT.slice(0, 42), false]);
});

test('5.4a: an unknown source is P-001', () => {
  assert.deepEqual(traceClaims(base([claim({ source: 'nope' })])).rejected, [{ id: 'c1', code: 'P-001' }]);
});

test('5.4a: offsets out of range, start >= end, non-integers and over 400 are P-002', () => {
  const codes = [{ end: 999 }, { start: 50, end: TEXT.length + 5 }, { start: 10, end: 10 }, { start: 5, end: 3 }, { start: 0.5 }, { start: -1 }].map((o) => traceClaims(base([claim(o)])).rejected[0].code);
  assert.deepEqual(codes, Array(6).fill('P-002'));
  const long = { sources: [{ id: 's1', text: 'a'.repeat(500) }] };
  assert.equal(traceClaims(base([claim({ statement: 'x', start: 0, end: 401 })], long)).rejected[0].code, 'P-002');
});

test('5.4a: a spaces-only passage is P-003', () => {
  const r = traceClaims(base([claim({ statement: 'x', start: 0, end: 3 })], { sources: [{ id: 's1', text: '   abc' }] }));
  assert.deepEqual(r.rejected, [{ id: 'c1', code: 'P-003' }]);
});

test('5.4a: a number in the statement must be in the passage (P-004), and is traced when it is', () => {
  const bad = traceClaims(base([claim({ statement: 'Interval is 90 days', start: 0, end: 42 })]));
  assert.equal(bad.rejected[0].code, 'P-004');
  const good = traceClaims(base([claim({ statement: 'Interval is 90 days', start: 43, end: TEXT.length })]));
  assert.deepEqual([good.traced.length, good.rejected.length], [1, 0]);
});

test('5.4a: a missing population, setting or intended use is P-005 and nothing is traced', () => {
  for (const k of ['population', 'setting', 'intendedUse']) {
    const r = traceClaims(base([claim()], { [k]: '  ' }));
    assert.deepEqual([r.ok, r.code, r.traced, r.rejected], [false, 'P-005', [], []]);
  }
  assert.equal(traceClaims(null).code, 'P-005');
});

test('5.4a: hostile strings are never echoed in a rejection', () => {
  const hostile = '<img src=x onerror=alert(1)> SECRET-STATEMENT';
  const r = traceClaims(base([claim({ id: hostile, statement: hostile + ' 77', source: 'nope' }), claim({ id: hostile, statement: hostile + ' 77' })]));
  assert.deepEqual(r.rejected.map((x) => [x.id, x.code]), [['(unreadable)', 'P-001'], ['(unreadable)', 'P-004']]);
  assert.ok(!JSON.stringify(r.rejected).includes('SECRET'));
  assert.ok(Object.keys(P_REFUSALS).length === 5);
});

test('5.4a: byte-identical runs, input unchanged, purity scan', () => {
  const req = base([claim(), claim({ id: 'c2', source: 'nope' })]);
  const before = JSON.stringify(req);
  assert.equal(JSON.stringify(traceClaims(req)), JSON.stringify(traceClaims(req)));
  assert.equal(JSON.stringify(req), before);
  const src = readFileSync(new URL('../ccis-pipeline-trace.js', import.meta.url), 'utf8').replace(/^\/\/.*$/gm, '');
  assert.ok(!/\bfetch\s*\(|localStorage|sessionStorage|indexedDB|Date\.now|new Date|Math\.random|setTimeout|\beval\b|new Function|\bimport\b/.test(src));
});
