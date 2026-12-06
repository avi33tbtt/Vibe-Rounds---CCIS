// Row 5.4b: map traced claims to members of an accepted draft. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mapClaims, PM_REFUSALS } from '../ccis-pipeline-map.js';

const traced = [{ id: 'c1', passage: 'Reviewed every 90 days.' }, { id: 'c2', passage: 'Adults with diabetes.' }];
const art = { manifest: { id: 'x' }, fields: [{ key: 'a' }], interval: { days: 90 } };
const req = (o = {}) => ({ artefact: art, assumptions: [], traced, mappings: [{ member: 'fields', claim: 'c2' }, { member: 'interval', claim: 'c1' }], ...o });
const codes = (r) => r.refusals.map((x) => x.code);

test('5.4b: a full good mapping gives sorted rows, confirmed false, label draft', () => {
  const r = mapClaims(req());
  assert.deepEqual([r.ok, r.label, r.unmapped, r.refusals], [true, 'draft', [], []]);
  assert.deepEqual(r.rows.map((x) => [x.member, x.claim, x.confirmed]), [['fields', 'c2', false], ['interval', 'c1', false]]);
});

test('5.4b: a claim that was not traced is PM-001', () => {
  assert.ok(codes(mapClaims(req({ mappings: [{ member: 'fields', claim: 'c2' }, { member: 'interval', claim: 'c1' }, { member: 'fields', claim: 'zzz' }] }))).includes('PM-001'));
});

test('5.4b: a mapping to manifest or an absent member is PM-002', () => {
  const r = mapClaims(req({ mappings: [...req().mappings, { member: 'manifest', claim: 'c1' }, { member: 'nope', claim: 'c1' }] }));
  assert.deepEqual(codes(r), ['PM-002', 'PM-002']);
});

test('5.4b: a member with neither mapping nor assumption is PM-003; an assumption satisfies it', () => {
  const m = [{ member: 'fields', claim: 'c2' }];
  assert.ok(codes(mapClaims(req({ mappings: m }))).includes('PM-003'));
  const r = mapClaims(req({ mappings: m, assumptions: [{ member: 'interval', note: 'n' }] }));
  assert.ok(!codes(r).includes('PM-003'));
  assert.deepEqual(r.unmapped, ['interval']);
});

test('5.4b: the same member and claim twice is PM-004', () => {
  assert.deepEqual(codes(mapClaims(req({ mappings: [...req().mappings, { member: 'fields', claim: 'c2' }] }))), ['PM-004']);
});

test('5.4b: a number must be in a mapped passage (PM-005); an assumption does not excuse it', () => {
  const bad = mapClaims(req({ mappings: [{ member: 'fields', claim: 'c2' }, { member: 'interval', claim: 'c2' }] }));
  assert.deepEqual(bad.refusals, [{ code: 'PM-005', member: 'interval' }]);
  const asm = mapClaims(req({ mappings: [{ member: 'fields', claim: 'c2' }], assumptions: [{ member: 'interval', note: 'n' }] }));
  assert.deepEqual(codes(asm), ['PM-005']);
});

test('5.4b: hostile member names and values are never echoed', () => {
  const hostile = '<script>alert(1)</script>SECRET';
  const r = mapClaims(req({ artefact: { ...art, [hostile]: { v: 77 } }, mappings: [{ member: hostile, claim: 'c1' }, { member: hostile, claim: 'bad' }, { member: 'fields', claim: 'c2' }, { member: 'interval', claim: 'c1' }] }));
  assert.ok(!JSON.stringify(r.refusals).includes('SECRET'));
  assert.ok(r.refusals.every((x) => x.member === '(unreadable)' || /^[A-Za-z]/.test(x.member)));
  assert.equal(mapClaims(null).refusals[0].code, 'PM-006');
  assert.equal(Object.keys(PM_REFUSALS).length, 6);
});

test('5.4b: byte-identical runs, input unchanged, purity scan', () => {
  const input = req();
  const before = JSON.stringify(input);
  assert.equal(JSON.stringify(mapClaims(input)), JSON.stringify(mapClaims(input)));
  assert.equal(JSON.stringify(input), before);
  const src = readFileSync(new URL('../ccis-pipeline-map.js', import.meta.url), 'utf8').replace(/^\/\/.*$/gm, '');
  assert.ok(!/\bfetch\s*\(|localStorage|sessionStorage|indexedDB|Date\.now|new Date|Math\.random|setTimeout|\beval\b|new Function|\bimport\b/.test(src));
});
