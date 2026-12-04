// Ecosystem row E4 (ED-134): the pathway filter is wired into the page. jsdom over the committed index.html with scripts run.
// Prototype. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { buildApp } from '../scripts/build-app.js';

const ROOT = new URL('../', import.meta.url);
const html = readFileSync(new URL('index.html', ROOT), 'utf8');
const ENV_TEXT = readFileSync(new URL('ccis/fixtures/snake/boundary/boundary-01-edge-inside.envelope.json', ROOT), 'utf8');
const PATH = 'snake.documentation-path@0.1.0';

function picked() {
  const out = [];
  const walk = (rel) => {
    for (const name of readdirSync(new URL(`market/${rel}`, ROOT)).sort()) {
      const r = rel ? `${rel}/${name}` : name;
      if (statSync(new URL(`market/${r}`, ROOT)).isDirectory()) walk(r);
      else out.push({ path: `market/${r}`, text: readFileSync(new URL(`market/${r}`, ROOT), 'utf8') });
    }
  };
  walk('');
  return out;
}
const page = () => new JSDOM(html, { runScripts: 'dangerously', beforeParse(w) { w.structuredClone = (x) => w.JSON.parse(w.JSON.stringify(x)); } }).window;
async function until(w, cond) { for (let i = 0; i < 200 && !cond(); i++) await new Promise((r) => w.setTimeout(r, 0)); }
async function pickMarket(w, items) {
  const input = w.document.querySelector('#market input[type=file]');
  Object.defineProperty(input, 'files', { value: items.map((i) => ({ webkitRelativePath: i.path, name: i.path.split('/').pop(), text: async () => i.text })), configurable: true });
  input.dispatchEvent(new w.Event('change'));
  await until(w, () => w.document.querySelector('#market table, #market [role=alert]'));
}
async function pickEnvelope(w) {
  const input = w.document.querySelector('#import input[type=file]');
  Object.defineProperty(input, 'files', { value: [{ name: 'e.json', size: ENV_TEXT.length, text: async () => ENV_TEXT }], configurable: true });
  input.dispatchEvent(new w.Event('change'));
  await until(w, () => w.document.querySelector('#import [aria-live] p.refusal, #import [aria-live] p.muted'));
}
const choose = (w, i, v) => { const s = w.document.querySelectorAll('#select select')[i]; s.value = v; s.dispatchEvent(new w.Event('change')); };
const pf = (w) => w.document.getElementById('pathfilter');
const rows = (w) => [...pf(w).querySelectorAll('details')];
const visible = (w) => rows(w).filter((d) => !d.hidden).length;

test('1: a fresh page says to load a market first', () => {
  assert.match(pf(page()).textContent, /Load a shared library first\./);
});

test('2: with a market and no pathway it says to choose a pathway first', async () => {
  const w = page();
  await pickMarket(w, picked());
  assert.match(pf(w).textContent, /Choose a pathway first\./);
  assert.equal(rows(w).length, 0);
});

test('3: choosing the pathway lists the two snake packages as lining up with nothing (ED-132)', async () => {
  const w = page();
  await pickMarket(w, picked());
  choose(w, 1, PATH);
  assert.equal(rows(w).length, 2);
  for (const d of rows(w)) assert.match(d.querySelector('summary').textContent, /: No inputs line up, /);
  assert.match(pf(w).textContent, /2 analyses\./);
});

test('4: the filter select hides and shows rows', async () => {
  const w = page();
  await pickMarket(w, picked());
  choose(w, 1, PATH);
  const sel = pf(w).querySelector('select');
  sel.value = 'fits'; sel.dispatchEvent(new w.Event('change'));
  assert.equal(visible(w), 0);
  sel.value = 'all'; sel.dispatchEvent(new w.Event('change'));
  assert.equal(visible(w), 2);
});

test('5: importing an envelope changes nothing in the filter (no context is used)', async () => {
  const w = page();
  await pickMarket(w, picked());
  choose(w, 1, PATH);
  const before = pf(w).textContent;
  await pickEnvelope(w);
  assert.equal(pf(w).textContent, before);
});

test('6: clearing the pathway choice returns the filter to the choose-first sentence', async () => {
  const w = page();
  await pickMarket(w, picked());
  choose(w, 1, PATH);
  assert.equal(rows(w).length, 2);
  choose(w, 1, '');
  assert.match(pf(w).textContent, /Choose a pathway first\./);
  assert.equal(rows(w).length, 0);
});

test('7: the compatibility view is unchanged: the packages still read as Needs data', async () => {
  const w = page();
  await pickMarket(w, picked());
  choose(w, 1, PATH);
  assert.equal(w.ccisApp.catalogueState().needsData, 2);
  assert.ok([...w.document.querySelectorAll('#compat h3')].some((h) => h.textContent.startsWith('Needs data')));
});

test('8: no run wording, no inline handlers, and index.html equals a fresh build', async () => {
  const w = page();
  await pickMarket(w, picked());
  choose(w, 1, PATH);
  assert.equal(/can be run/i.test(pf(w).textContent), false);
  assert.equal(pf(w).querySelectorAll('[onclick], [onchange], [onerror]').length, 0);
  assert.equal(html, buildApp());
});
