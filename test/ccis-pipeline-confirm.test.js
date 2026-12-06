// Row 5.4c: human confirmation per mapping. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { confirmMappings, PC_REFUSALS } from '../ccis-pipeline-confirm.js';

const rows = [{ member: 'fields', claim: 'c2', passage: 'p', confirmed: false }, { member: 'interval', claim: 'c1', passage: 'q', confirmed: false }];
const dec = (member, claim, o = {}) => ({ member, claim, decision: 'confirm', reviewer: 'Reviewer A', date: '2026-12-07', ...o });
const all = [dec('fields', 'c2'), dec('interval', 'c1')];
const rec = { population: 'adults', setting: 'clinic', intendedUse: 'documentation', reviewer: 'Reviewer A', version: '0.1.0' };
const req = (o = {}) => ({ rows, decisions: all, validationRecord: rec, version: '0.1.0', ...o });
const c = (list) => list.map((x) => x.code);

test('5.4c: every row confirmed with a complete record may claim validated', () => {
  const r = confirmMappings(req());
  assert.deepEqual([r.canClaimValidated, r.reasons, r.refusals, r.label], [true, [], [], 'draft']);
  assert.deepEqual(r.rows.map((x) => [x.confirmed, x.status, x.reviewer]), [[true, 'confirmed', 'Reviewer A'], [true, 'confirmed', 'Reviewer A']]);
});

test('5.4c: a pending row (PC-004) and a rejected row both block', () => {
  assert.deepEqual(c(confirmMappings(req({ decisions: [all[0]] })).reasons), ['PC-004']);
  const rej = confirmMappings(req({ decisions: [all[0], dec('interval', 'c1', { decision: 'reject' })] }));
  assert.deepEqual([rej.canClaimValidated, c(rej.reasons), rej.rows[1].status, rej.rows[1].reviewer], [false, ['PC-004'], 'rejected', undefined]);
});

test('5.4c: no rows is PC-005', () => {
  assert.deepEqual(c(confirmMappings(req({ rows: [], decisions: [] })).reasons), ['PC-005']);
});

test('5.4c: a missing or incomplete validation record is PC-006', () => {
  assert.deepEqual(c(confirmMappings(req({ validationRecord: undefined })).reasons), ['PC-006']);
  assert.deepEqual(c(confirmMappings(req({ validationRecord: { ...rec, setting: '  ' } })).reasons), ['PC-006']);
});

test('5.4c: a record naming a different version is PC-007', () => {
  const r = confirmMappings(req({ version: '0.2.0' }));
  assert.deepEqual([r.canClaimValidated, c(r.reasons)], [false, ['PC-007']]);
});

test('5.4c: unknown row PC-001, duplicate PC-002 (first stands), blank reviewer or bad date PC-003', () => {
  assert.deepEqual(c(confirmMappings(req({ decisions: [...all, dec('nope', 'c1')] })).refusals), ['PC-001']);
  const dup = confirmMappings(req({ decisions: [...all, dec('fields', 'c2', { decision: 'reject' })] }));
  assert.deepEqual([c(dup.refusals), dup.canClaimValidated], [['PC-002'], true]);
  const blank = confirmMappings(req({ decisions: [dec('fields', 'c2', { reviewer: ' ' }), all[1]] }));
  assert.deepEqual([c(blank.refusals), blank.canClaimValidated, blank.rows[0].status], [['PC-003'], false, 'pending']);
  const bad = confirmMappings(req({ decisions: [all[0], dec('interval', 'c1', { date: '07/12/2026' })] }));
  assert.deepEqual([c(bad.refusals), bad.canClaimValidated], [['PC-003'], false]);
});

test('5.4c: hostile strings are never echoed in reasons or refusals; unreadable request is PC-008', () => {
  const h = '<img onerror=alert(1)>SECRET';
  const r = confirmMappings(req({ decisions: [...all, dec(h, h, { reviewer: h })], validationRecord: { ...rec, reviewer: h } }));
  assert.ok(!JSON.stringify([r.reasons, r.refusals]).includes('SECRET'));
  assert.deepEqual(c(confirmMappings(null).refusals), ['PC-008']);
  assert.equal(Object.keys(PC_REFUSALS).length, 8);
});

test('5.4c: byte-identical runs, input unchanged, purity scan', () => {
  const input = req();
  const before = JSON.stringify(input);
  assert.equal(JSON.stringify(confirmMappings(input)), JSON.stringify(confirmMappings(input)));
  assert.equal(JSON.stringify(input), before);
  const src = readFileSync(new URL('../ccis-pipeline-confirm.js', import.meta.url), 'utf8').replace(/^\/\/.*$/gm, '');
  assert.ok(!/\bfetch\s*\(|localStorage|sessionStorage|indexedDB|Date\.now|new Date|Math\.random|setTimeout|\beval\b|new Function|\bimport\b/.test(src));
});
