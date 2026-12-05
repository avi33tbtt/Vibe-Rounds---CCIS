// Row 4.6d: the clinician view is wired into the page. jsdom over the committed index.html with scripts run. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const ROOT = new URL('../', import.meta.url);
const html = readFileSync(new URL('index.html', ROOT), 'utf8');
const DIR = 'market-diabetes-ckd';
const SNAKE = 'market';
const PATH = 'diabetes-ckd.documentation-path@0.1.0';
const fx = (n, ext) => readFileSync(new URL(`ccis/fixtures/diabetes-ckd/${n}.${ext}.json`, ROOT), 'utf8');
// The shipped fixtures list no applied pathway (D-309): the test hands the page an in-memory copy that does.
const envText = (n) => { const e = JSON.parse(fx(n, 'envelope')); e.applied.pathways = [{ id: 'diabetes-ckd.documentation-path', type: 'pathway', version: '0.1.0' }]; return JSON.stringify(e); };

function picked(DIR) {
  const out = [];
  const walk = (rel) => {
    for (const name of readdirSync(new URL(`${DIR}/${rel}`, ROOT)).sort()) {
      const r = rel ? `${rel}/${name}` : name;
      if (statSync(new URL(`${DIR}/${r}`, ROOT)).isDirectory()) walk(r);
      else out.push({ path: `${DIR}/${r}`, text: readFileSync(new URL(`${DIR}/${r}`, ROOT), 'utf8') });
    }
  };
  walk('');
  return out;
}
const page = () => new JSDOM(html, { runScripts: 'dangerously', beforeParse(w) { w.structuredClone = (x) => w.JSON.parse(w.JSON.stringify(x)); } }).window;
async function until(w, cond) { for (let i = 0; i < 200 && !cond(); i++) await new Promise((r) => w.setTimeout(r, 0)); }
async function pickMarket(w, dir = DIR) {
  const input = w.document.querySelector('#market input[type=file]');
  Object.defineProperty(input, 'files', { value: picked(dir).map((i) => ({ webkitRelativePath: i.path, name: i.path.split('/').pop(), text: async () => i.text })), configurable: true });
  input.dispatchEvent(new w.Event('change'));
  await until(w, () => w.document.querySelector('#market table, #market [role=alert]'));
}
async function pickEnvelope(w, ENV_TEXT) {
  const input = w.document.querySelector('#import input[type=file]');
  Object.defineProperty(input, 'files', { value: [{ name: 'e.json', size: ENV_TEXT.length, text: async () => ENV_TEXT }], configurable: true });
  input.dispatchEvent(new w.Event('change'));
  await until(w, () => w.document.querySelector('#import [aria-live] p.refusal, #import [aria-live] p.muted'));
}
const choose = (w, i, v) => { const s = w.document.querySelectorAll('#select select')[i]; s.value = v; s.dispatchEvent(new w.Event('change')); };
const btn = (w, root, label) => [...w.document.querySelectorAll(`${root} button`)].find((b) => b.textContent.trim() === label);
const boxes = (w) => [...w.document.querySelectorAll('#run input[type=checkbox]')].filter((b) => !b.getAttribute('aria-label'));
const typeTime = (w, time) => { const t = w.document.querySelector('#run input[aria-label="Evaluation time"]'); t.value = time; t.dispatchEvent(new w.Event('input')); };
const plain = (x) => JSON.parse(JSON.stringify(x));
async function ready(name) {
  const w = page();
  await pickMarket(w);
  await pickEnvelope(w, envText(name));
  choose(w, 1, PATH);
  return w;
}




const exp = (n) => JSON.parse(fx(n, 'expected'));
const text = (w, sel) => w.document.querySelector(sel).textContent;
const runIt = async (n) => { const w = await ready(n); typeTime(w, exp(n).evaluationTime); btn(w, '#run', 'Run').click(); return w; };
const rows = (w) => [...w.document.querySelectorAll('#clinician [aria-live] li')].filter((li) => li.querySelector('strong'));
const KEYS = ['catalogueState', 'checksumOf', 'draftState', 'exportState', 'formState', 'importState', 'remoteState', 'resultsState', 'runState', 'selectorState', 'state'];

test('(1) on load the clinician section holds the guidance, the draft sentence and No run yet.', () => {
  const w = page();
  const t = text(w, '#clinician');
  assert.ok(t.includes('Clinician reading') && t.includes('How to read this screen'));
  for (const h of ['What this screen is', 'What each status means', 'Missing is not the same as absent', 'What this screen does not do', 'Before any real use']) assert.ok(t.includes(h), h);
  assert.ok(t.includes('The guidance wording is a draft and has not been reviewed.'));
  assert.ok(t.includes('No run yet.'));
});

test('(2) running normal-01-targets gives six rows and the documented value', async () => {
  const w = await runIt('normal-01-targets');
  assert.equal(rows(w).length, 6);
  assert.ok(text(w, '#clinician').includes('sampleGap ✓ Documented Documented in the record. 150 min'));
});

test('(3) the window row says a setting is off and shows no value', async () => {
  const w = await runIt('normal-01-targets');
  const row = rows(w).find((li) => li.querySelector('strong').textContent === 'sampleWithinWindow');
  assert.equal(row.textContent, 'sampleWithinWindow ○ Setting off Needs a local setting that is switched off.');
});

test('(4) out-of-scope-01 gives two needs-data rows and no value for them', async () => {
  const w = await runIt('out-of-scope-01-hba1c-not-performed');
  const nd = rows(w).filter((li) => li.textContent.includes('Needs data that is not in the record.'));
  assert.deepEqual(nd.map((li) => li.querySelector('strong').textContent), ['sampleGap', 'sampleOrder']);
  for (const li of nd) assert.equal(li.textContent.includes('No value shown.') || li.textContent.includes(' min'), false);
});

test('(5) the technical results section still shows its headline', async () => {
  const w = await runIt('normal-01-targets');
  assert.ok(text(w, '#results').includes('Run complete: 6 results.'));
});

test('(6) changing the choice or clearing the import or market resets the clinician section', async () => {
  for (const reset of [(w) => choose(w, 1, ''), (w) => btn(w, '#import', 'Clear').click(), (w) => btn(w, '#market', 'Clear').click()]) {
    const w = await runIt('normal-01-targets');
    assert.equal(rows(w).length, 6);
    reset(w);
    assert.equal(rows(w).length, 0);
    assert.ok(text(w, '#clinician').includes('No run yet.'));
  }
});

test('(7) window.ccisApp keys are unchanged and a run makes no network call', async () => {
  const w = page();
  let calls = 0;
  for (const name of ['fetch', 'XMLHttpRequest', 'WebSocket']) w[name] = function spy() { calls += 1; };
  assert.deepEqual(Object.keys(w.ccisApp).sort(), KEYS);
  await pickMarket(w);
  await pickEnvelope(w, envText('normal-01-targets'));
  choose(w, 1, PATH);
  typeTime(w, exp('normal-01-targets').evaluationTime);
  btn(w, '#run', 'Run').click();
  assert.equal(rows(w).length, 6);
  assert.equal(calls, 0);
});

test('(8) a refused context leaves No run yet. and never a row', async () => {
  const w = page();
  await pickMarket(w);
  await pickEnvelope(w, envText('failure-01-kidney-context-missing'));
  choose(w, 1, PATH);
  assert.equal(rows(w).length, 0);
  assert.ok(text(w, '#clinician').includes('No run yet.'));
});
