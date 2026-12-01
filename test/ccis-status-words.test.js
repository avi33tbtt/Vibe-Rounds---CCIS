// Row U1.6: the result status words live in one file. Node only. Synthetic data only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { STATUSES, STATUS_WORDING, statusById, statusByState, labelOf } from '../ccis-status-words.js';
import { GUIDANCE } from '../ccis-app-guidance.js';
import { clinicianModel, CLINICIAN_SENTENCES } from '../ccis-app-clinician.js';
import { STATUS_WORDS } from '../ccis-compat-words.js';

const raw = JSON.parse(readFileSync('ccis-status-words.json', 'utf8'));
const frozen = (o) => Object.isFrozen(o) && Object.values(o).every((v) => v === null || typeof v !== 'object' || frozen(v));

test('the file has the seven statuses in the guidance order, each with id, state, label, meaning and line', () => {
  assert.equal(raw.form, 'ccis-status-words/1');
  assert.deepEqual(STATUSES.map((s) => s.label), ['Documented', 'Needs data', 'Cannot be given', 'Conflict', 'Does not apply', 'Setting off', 'Unreadable']);
  for (const s of STATUSES) {
    assert.deepEqual(Object.keys(s).sort(), ['id', 'label', 'line', 'meaning', 'state']);
    for (const k of ['id', 'label', 'meaning', 'line']) assert.ok(typeof s[k] === 'string' && s[k].length > 0 && s[k].length <= 120, `${s.id} ${k}`);
  }
  assert.equal(new Set(STATUSES.map((s) => s.id)).size, STATUSES.length);
});

test('state names are the run-record names and are unchanged by wording', () => {
  assert.deepEqual(STATUSES.map((s) => s.state), [null, 'needs-data', 'indeterminate', 'conflict', 'not-applicable', 'parameter-not-enabled', null]);
  assert.equal(statusByState('parameter-not-enabled').id, 'setting-off');
  assert.equal(statusByState('needs-data').label, 'Needs data');
  assert.equal(statusByState('nonsense'), undefined);
  assert.equal(statusByState(undefined), undefined);
  assert.equal(statusById('conflict').label, 'Conflict');
  assert.equal(labelOf('unlisted-id'), 'unlisted-id');
});

test('the data is frozen and marked as an unreviewed draft', () => {
  assert.ok(frozen(STATUSES) && frozen(STATUS_WORDING));
  assert.deepEqual({ ...STATUS_WORDING }, { status: 'draft-unreviewed', reviewer: null });
  assert.deepEqual({ ...GUIDANCE.wording }, { status: 'draft-unreviewed', reviewer: null });
});

test('no digit, verdict, colour or advice word in any status text', () => {
  const bad = /\b(normal|abnormal|high|low|overdue|due|good|poor|risk|alert|red|green|amber|yellow|orange|blue|should|must|recommend|advise)\b/i;
  for (const s of STATUSES) for (const t of [s.label, s.meaning, s.line]) { assert.equal(/\d/.test(t), false, t); assert.equal(bad.test(t), false, t); }
});

test('guidance, clinician view and compatibility words all read the shared file', () => {
  const items = GUIDANCE.sections.find((x) => x.id === 'statuses').items;
  assert.deepEqual(items, raw.statuses.map((s) => `${s.label}: ${s.meaning}`));
  for (const s of raw.statuses) assert.ok(CLINICIAN_SENTENCES.includes(s.line), s.id);
  assert.equal(STATUS_WORDS.needsData, 'Needs data');
  assert.equal(STATUS_WORDS.settingOff, 'Setting off');
  const run = (state) => clinicianModel({ record: { status: 'complete', results: [{ outputId: 'o', 'x-analytic': 'a', kind: 'value', state }] } }).rows[0];
  for (const s of raw.statuses.filter((x) => x.state !== null)) { const r = run(s.state); assert.equal(r.status, s.id); assert.equal(r.statusText, s.line); }
  assert.equal(run('a-state-nobody-listed').status, 'unreadable');
});

test('each status label and line is defined once: no other source file repeats them', () => {
  const files = readdirSync('.').filter((f) => /^ccis-.*\.js$/.test(f) && f !== 'ccis-status-words.js');
  for (const f of files) {
    const src = readFileSync(f, 'utf8');
    for (const s of raw.statuses) {
      for (const t of [s.meaning, s.line]) assert.equal(src.includes(`'${t}'`), false, `${f} repeats: ${t}`);
    }
    assert.equal(/'Cannot be given'|'Does not apply'|'Setting off'|'Needs data'(?!\.)/.test(src.replace(/\/\/.*$/gm, '')) && f !== 'ccis-compat.js', false, `${f} repeats a status label`);
  }
});

test('the module has no DOM, clock, storage or network and imports only the JSON', () => {
  const src = readFileSync('ccis-status-words.js', 'utf8').replace(/\/\/.*$/gm, '');
  assert.deepEqual([...src.matchAll(/^import .* from '(.*)' with/gm)].map((m) => m[1]), ['./ccis-status-words.json']);
  for (const w of ['document', 'window', 'fetch', 'localStorage', 'Date', 'Math.random', 'innerHTML', 'eval', 'structuredClone']) assert.equal(new RegExp(`\\b${w}\\b`).test(src), false, w);
});
