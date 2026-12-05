// Row 4.6c: the clinician view. jsdom, real DM/CKD market and a real run record. Synthetic data only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { importEnvelope } from '../ccis-import.js';
import { heldFromMarket } from '../ccis-app-import-report.js';
import { runForPage } from '../ccis-app-run.js';
import { mountClinicianView } from '../ccis-app-clinician-view.js';

const D = 'market-diabetes-ckd';
const idx = JSON.parse(readFileSync(`${D}/index.json`, 'utf8'));
const market = { index: idx, files: Object.fromEntries(idx.entries.map((e) => [e.path, readFileSync(`${D}/${e.path}`, 'utf8')])) };
const live = (n) => {
  const e = JSON.parse(readFileSync(`ccis/fixtures/diabetes-ckd/${n}.envelope.json`, 'utf8'));
  e.applied.pathways = [{ id: 'diabetes-ckd.documentation-path', type: 'pathway', version: '0.1.0' }];
  return runForPage({ market, pathwayKey: 'diabetes-ckd.documentation-path@0.1.0', importResult: importEnvelope(e, { held: heldFromMarket(market) }), evaluationTime: '2026-01-01T00:00:00Z' });
};
const NORMAL = live('normal-01-targets');
const rec = (results, extra = {}) => ({ ok: true, skipped: [], record: { status: 'completed', results, ...extra } });
const res = (o) => ({ 'x-analytic': 'a.b', outputId: 'o', kind: 'value', ...o });

function mount() {
  const w = new JSDOM('<div id="r"></div>').window;
  const states = [];
  const api = mountClinicianView({ document: w.document, root: w.document.getElementById('r'), onState: (s) => states.push(s) });
  return { w, d: w.document, api, states, last: () => states[states.length - 1], text: () => w.document.getElementById('r').textContent };
}

test('before a run: title, five guidance headings, the draft-wording sentence and No run yet.', () => {
  const m = mount();
  const t = m.text();
  assert.ok(t.includes('Clinician reading') && t.includes('How to read this screen'));
  for (const h of ['What this screen is', 'What each status means', 'Missing is not the same as absent', 'What this screen does not do', 'Before any real use']) assert.ok(t.includes(h), h);
  assert.ok(t.includes('The guidance wording is a draft and has not been reviewed.'));
  assert.ok(t.includes('No run yet.'));
  assert.equal(m.last().draftWording, true);
});

test('a completed run: six rows with their status texts and the documented value shown', () => {
  const m = mount();
  m.api.show(NORMAL);
  const lis = [...m.d.querySelectorAll('[aria-live] li')].filter((li) => li.querySelector('strong'));
  assert.equal(lis.length, 6);
  assert.ok(m.text().includes('sampleGap ✓ Documented Documented in the record. 150 min'));
  assert.ok(m.text().includes('sampleWithinWindow ○ Setting off Needs a local setting that is switched off.'));
  assert.deepEqual([m.last().rows, m.last().documented, m.last().shown], [6, 5, true]);
});

test('needs-data and indeterminate rows show their status text and why, never a value', () => {
  const m = mount();
  m.api.show(rec([res({ outputId: 'n', state: 'needs-data', missingDataNotes: ['No bite time.'] }), res({ outputId: 'i', state: 'indeterminate', value: { amount: 9, unit: 'min' } })]));
  const t = m.text();
  assert.ok(t.includes('n … Needs data Needs data that is not in the record.') && t.includes('No bite time.'));
  assert.ok(t.includes('i ? Cannot be given Cannot be given from the record.'));
  assert.equal(t.includes('9 min') || t.includes('No value shown.'), false);
  assert.deepEqual([m.last().needsData, m.last().indeterminate], [1, 1]);
});

test('a failed record and show(undefined) give fixed sentences and no rows', () => {
  const m = mount();
  m.api.show({ ok: true, record: { status: 'failed' } });
  assert.ok(m.text().includes('The run failed. No results.'));
  assert.equal(m.last().rows, 0);
  m.api.show(undefined);
  assert.ok(m.text().includes('No run yet.'));
  assert.equal(m.d.querySelectorAll('[aria-live] li').length, 0);
});

test('onState carries only booleans and counts', () => {
  const m = mount();
  m.api.show(NORMAL);
  for (const s of m.states) for (const v of Object.values(s)) assert.ok(typeof v === 'boolean' || typeof v === 'number' || s.state === v, JSON.stringify(s));
  const raw = JSON.stringify(m.states);
  assert.equal(raw.includes('150') || raw.includes('sampleGap') || raw.includes('mg/dL'), false);
});

test('reset returns to No run yet. with zero counts; a second show replaces, never appends', () => {
  const m = mount();
  m.api.show(NORMAL);
  m.api.show(NORMAL);
  assert.equal(m.d.querySelectorAll('[aria-live] h3').length, 1);
  m.api.reset();
  assert.ok(m.text().includes('No run yet.'));
  assert.deepEqual([m.last().rows, m.last().shown], [0, false]);
});

test('120 results show 100 rows and "and 20 more"', () => {
  const m = mount();
  m.api.show(rec(Array.from({ length: 120 }, (_, i) => res({ outputId: `o${i}`, value: { amount: i, unit: 'min' } }))));
  assert.equal([...m.d.querySelectorAll('[aria-live] li')].filter((li) => li.querySelector('strong')).length, 100);
  assert.ok(m.text().includes('and 20 more'));
  assert.equal(m.last().rows, 120);
});

test('source scan: no innerHTML, storage, network, style, colour word or eval; exactly four imports', () => {
  const src = readFileSync('ccis-app-clinician-view.js', 'utf8').replace(/\/\/.*$/gm, '');
  for (const w of ['innerHTML', 'localStorage', 'sessionStorage', 'fetch', 'XMLHttpRequest', 'style', 'eval', 'Date', 'Math.random']) assert.equal(new RegExp(`\\b${w}\\b`).test(src), false, w);
  assert.equal(/\b(red|green|amber|yellow|orange|blue|color|colour)\b/i.test(src), false);
  assert.deepEqual([...src.matchAll(/^import .* from '(.*)';$/gm)].map((x) => x[1]), ['./ccis-app-dom.js', './ccis-app-clinician.js', './ccis-app-guidance.js', './ccis-status-badge.js']);
});
