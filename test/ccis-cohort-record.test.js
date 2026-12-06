// Row 5.6b: cohort analytics record with provenance. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cohortRecord, CP_REFUSALS } from '../ccis-cohort-record.js';
import { maskCounts, maskTally } from '../ccis-cohort-mask.js';
import { canonicalize, checksumOf } from '../ccis-compile.js';

const load = (f) => JSON.parse(readFileSync(new URL(`../ccis/fixtures/cohort/${f}`, import.meta.url), 'utf8'));
const definition = load('definition.json').definition;
const masked = maskCounts({ manifest: load('expected.json').manifest });
const SUM = `sha256:${'a'.repeat(64)}`;
const an = (o = {}) => ({ id: 'dm.gap', version: '0.1.0', checksum: SUM, counts: { within: 12, beyond: 3, indeterminate: 15 }, ...o });
const req = (o = {}) => ({ definition, masked, analytics: [an()], evaluationTime: '2026-12-07T09:00:00Z', ...o });
const MASKED = { masked: true };

test('5.6b: a full record on the 30-subject fixture carries provenance, labels and a checksum', () => {
  const r = cohortRecord(req());
  assert.equal(r.ok, true);
  const x = r.record;
  assert.deepEqual([x.recordForm, x.labels, x.definition.id, x.definition.version, x.masking, x.evaluationTime], ['ccis-cohort-record/1', ['descriptive', 'synthetic'], definition.id, definition.version, { threshold: 5, applied: true }, '2026-12-07T09:00:00Z']);
  assert.deepEqual([x.eligibility.counts.total, x.analytics[0].id, x.analytics[0].checksum], [30, 'dm.gap', SUM]);
  assert.match(x.definition.checksum, /^sha256:[0-9a-f]{64}$/);
});

test('5.6b: analytic tallies are masked: the small cell and the next smallest', () => {
  const r = cohortRecord(req({ analytics: [an({ counts: { within: 40, beyond: 3, indeterminate: 7 } })] }));
  assert.deepEqual(r.record.analytics[0].counts, { beyond: MASKED, indeterminate: MASKED, within: 40, total: 50 });
  assert.deepEqual(maskTally({ a: 1, b: 9 }).counts, { a: MASKED, b: MASKED, total: 10 });
});

test('5.6b: a missing id, version or checksum, a bad checksum, a bad tally and a duplicate are CP-001', () => {
  for (const bad of [an({ version: undefined }), an({ checksum: undefined }), an({ checksum: 'sha256:xyz' }), an({ id: '<b>' }), an({ counts: { within: -1 } }), an({ counts: undefined })]) {
    assert.deepEqual(cohortRecord(req({ analytics: [bad] })), { ok: false, code: 'CP-001' });
  }
  assert.equal(cohortRecord(req({ analytics: [an(), an()] })).code, 'CP-001');
  assert.equal(cohortRecord(req({ analytics: null })).code, 'CP-001');
});

test('5.6b: the bytes hold no subject key and no record id', () => {
  const t = cohortRecord(req()).text;
  assert.ok(!/S-0\d\d/.test(t));
  assert.ok(!/-r\d/.test(t));
});

test('5.6b: the evaluation time is echoed as given; a blank, long or non-text time is CP-003', () => {
  assert.equal(cohortRecord(req({ evaluationTime: 'any text we are given' })).record.evaluationTime, 'any text we are given');
  for (const t of ['', '  ', 'x'.repeat(41), 20261207, undefined]) assert.equal(cohortRecord(req({ evaluationTime: t })).code, 'CP-003');
});

test('5.6b: identical bytes on two runs, and the checksum is the compiler checksum of the other members', () => {
  const a = cohortRecord(req());
  assert.equal(a.text, cohortRecord(req()).text);
  const { checksum, ...rest } = a.record;
  assert.equal(checksum, checksumOf(canonicalize(rest).text));
});

test('5.6b: changing one analytic version or the definition changes the checksum', () => {
  const base = cohortRecord(req()).record;
  const v = cohortRecord(req({ analytics: [an({ version: '0.1.1' })] })).record;
  assert.notEqual(v.checksum, base.checksum);
  const d = cohortRecord(req({ definition: { ...definition, version: '0.2.0' } })).record;
  assert.notEqual(d.definition.checksum, base.definition.checksum);
  assert.notEqual(d.checksum, base.checksum);
});

test('5.6b: unreadable masked counts are CP-002, an unreadable definition CP-004; purity scan', () => {
  assert.equal(cohortRecord(req({ masked: { ok: false, code: 'CM-002' } })).code, 'CP-002');
  assert.equal(cohortRecord(req({ masked: null })).code, 'CP-002');
  assert.equal(cohortRecord(req({ definition: null })).code, 'CP-004');
  assert.equal(cohortRecord(req({ definition: { ...definition, id: '<script>' } })).code, 'CP-004');
  assert.equal(Object.keys(CP_REFUSALS).length, 4);
  const src = readFileSync(new URL('../ccis-cohort-record.js', import.meta.url), 'utf8').replace(/^\/\/.*$/gm, '');
  assert.ok(!/\bfetch\s*\(|localStorage|sessionStorage|indexedDB|Date\.now|new Date|Math\.random|setTimeout|\beval\b|new Function|\bimport\(/.test(src));
  assert.deepEqual(src.match(/^import .*$/gm), ["import { canonicalize, checksumOf } from './ccis-compile.js';", "import { maskTally } from './ccis-cohort-mask.js';"]);
});
