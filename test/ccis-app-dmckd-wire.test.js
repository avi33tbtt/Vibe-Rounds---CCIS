// Row 4.5g.1: the page runs the diabetes and CKD demo. jsdom over the committed index.html with scripts run. Synthetic data only. Not for clinical use.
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
const EMPTY = { ready: false, selected: 0, ran: false, failed: false, results: 0, skipped: 0, refused: false };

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

test('(1) the folder loads: seven entries, no refusal', async () => {
  const w = page();
  await pickMarket(w);
  assert.deepEqual(plain(w.ccisApp.state()), { marketLoaded: true, entries: 7, runs: 0, refused: false });
});

test('(2) the selector offers the one pathway and choosing it makes the run ready', async () => {
  const w = await ready('normal-01-targets');
  const options = [...w.document.querySelectorAll('#select select')[1].options].map((o) => o.value).filter((v) => v !== '');
  assert.deepEqual(options, [PATH]);
  assert.equal(w.ccisApp.runState().ready, true);
});

test('(3) the normal fixture imports with every record accepted', async () => {
  const w = await ready('normal-01-targets');
  assert.match(text(w, '#import'), /\d+ accepted, 0 rejected, 0 unmapped, 0 ambiguous, \d+ in total/);
});

test('(4) a context missing one element reads Incompatible and Run stays off (D-312)', async () => {
  for (const n of ['failure-01-kidney-context-missing', 'failure-02-diabetes-context-missing']) {
    const w = await ready(n);
    assert.match(text(w, '#compat'), /Incompatible 1|Incompatible 2/, n);
    assert.match(text(w, '#compat'), /does not list the element/, n);
    assert.equal(btn(w, '#run', 'Run').disabled, true, n);
    assert.equal(w.ccisApp.runState().selected, 0, n);
  }
});

test('(5) the normal fixture runs: six results, the values equal the expected file', async () => {
  const w = await runIt('normal-01-targets');
  assert.deepEqual(plain(w.ccisApp.runState()), { ready: true, selected: 1, ran: true, failed: false, results: 6, skipped: 0, refused: false });
  const shown = text(w, '#results');
  for (const r of exp('normal-01-targets').results) {
    if (r.value?.amount !== undefined) assert.ok(shown.includes(`${r.outputId}: ${r.value.amount}`), r.outputId);
    else if (r.value?.label !== undefined) assert.ok(shown.includes(`${r.outputId}: ${r.value.label}`), r.outputId);
    else assert.ok(shown.includes(`${r.outputId}: No value.`), r.outputId);
  }
});

test('(6) an unknown kidney sample time gives no gap and no order, never zero', async () => {
  const w = await runIt('failure-03-kidney-time-unknown');
  const shown = text(w, '#results');
  assert.ok(shown.includes('sampleGap: No value.') && shown.includes('sampleOrder: No value.'));
  assert.ok(!/sampleGap: \d/.test(shown));
  assert.ok(shown.includes('creatinineUmolL: 100 umol/L'));
});

test('(7) an undeclared creatinine unit gives no converted number; the other results stay', async () => {
  const w = await runIt('unit-conversion-01-undeclared-unit');
  const shown = text(w, '#results');
  assert.ok(shown.includes('creatinineUmolL: No value.'));
  assert.ok(shown.includes('sampleGap: 150 min') && shown.includes('glucoseMgdL: 90 mg/dL'));
});

test('(8) loading the snake market afterwards resets the run; no free text or on* attribute on the page', async () => {
  const w = await runIt('normal-01-targets');
  assert.equal(w.ccisApp.runState().ran, true);
  assert.ok(!text(w, '#results').includes('synthetic diabetes statement'));
  await pickMarket(w, SNAKE);
  await until(w, () => w.ccisApp.runState().ran === false);
  assert.deepEqual(plain(w.ccisApp.runState()), EMPTY);
  assert.equal(w.ccisApp.state().entries, JSON.parse(readFileSync(new URL('market/index.json', ROOT), 'utf8')).entries.length);
  assert.equal([...w.document.querySelectorAll('*')].some((e) => [...e.attributes].some((a) => a.name.startsWith('on'))), false);
});
