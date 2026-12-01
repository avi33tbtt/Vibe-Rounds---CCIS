// Row 4.6b: the clinician guidance text. Node only. Synthetic data only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GUIDANCE } from '../ccis-app-guidance.js';

const all = () => [GUIDANCE.title, ...GUIDANCE.sections.flatMap((s) => [s.heading, ...s.items])];
const items = () => GUIDANCE.sections.flatMap((s) => s.items);
const frozen = (o) => Object.isFrozen(o) && Object.values(o).every((v) => v === null || typeof v !== 'object' || frozen(v));

test('GUIDANCE is deeply frozen and has exactly the five sections', () => {
  assert.ok(frozen(GUIDANCE));
  assert.deepEqual(GUIDANCE.sections.map((s) => s.id), ['what', 'statuses', 'missing', 'limits', 'use']);
});

test('the wording is marked as an unreviewed draft with no reviewer', () => {
  assert.deepEqual(GUIDANCE.wording, { status: 'draft-unreviewed', reviewer: null });
});

test('the statuses section has seven items, one per status, each starting with its label', () => {
  const s = GUIDANCE.sections.find((x) => x.id === 'statuses').items;
  const labels = ['Documented', 'Needs data', 'Cannot be given', 'Conflict', 'Does not apply', 'Setting off', 'Unreadable'];
  assert.equal(s.length, 7);
  labels.forEach((l, i) => assert.ok(s[i].startsWith(`${l}: `), l));
});

test('every item is a non-empty string of at most 120 characters; at most 25 items', () => {
  assert.ok(items().length <= 25);
  for (const t of items()) { assert.equal(typeof t, 'string'); assert.ok(t.length > 0 && t.length <= 120, t); }
});

test('no digit appears anywhere: no value, band or threshold', () => {
  for (const t of all()) assert.equal(/\d/.test(t), false, t);
});

test('no verdict, colour or advice word appears in any heading or item', () => {
  const bad = /\b(normal|abnormal|high|low|overdue|due|good|poor|risk|alert|red|green|amber|yellow|orange|blue|should|must|recommend|advise)\b/i;
  for (const t of all()) assert.equal(bad.test(t), false, t);
});

test('the required statements are present', () => {
  const text = all().join(' ').toLowerCase();
  for (const w of ['prototype', 'synthetic', 'not a recommendation', 'judgement']) assert.ok(text.includes(w), w);
});

test('source scan: no DOM, clock, network, eval; the only import is the shared status words', () => {
  const src = readFileSync('ccis-app-guidance.js', 'utf8').replace(/\/\/.*$/gm, '');
  for (const w of ['document', 'window', 'fetch', 'localStorage', 'Date', 'Math.random', 'innerHTML', 'eval']) assert.equal(new RegExp(`\\b${w}\\b`).test(src), false, w);
  assert.deepEqual([...src.matchAll(/^import .* from '(.*)';$/gm)].map((m) => m[1]), ['./ccis-status-words.js']);
});
