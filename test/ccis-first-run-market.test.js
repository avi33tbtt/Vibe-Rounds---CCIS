// Row U3.3b2: the first-run card on the shared library (folder) screen. jsdom, view only (no page). Synthetic data only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { mountMarketView } from '../ccis-app-market-view.js';
import { loadFromFiles, marketView } from '../ccis-app-market.js';
import { libraryItems, sampleInfo } from '../ccis-sample.js';

const sampleFor = (id, items = () => libraryItems(id)) => ({ info: sampleInfo(id), items });
function rig(sample) {
  const w = new JSDOM('<!doctype html><body><div id="r"></div></body>').window;
  const root = w.document.getElementById('r');
  const states = [];
  const handle = mountMarketView({ document: w.document, root, onState: (s) => states.push(s), sample });
  const cardButton = () => root.querySelector('.first-run button');
  return { w, root, states, handle, cardButton, last: () => states[states.length - 1] };
}
async function pick(w, root, items) {
  const input = root.querySelector('input[type=file]');
  Object.defineProperty(input, 'files', { value: items.map((i) => ({ webkitRelativePath: i.path, name: i.path.split('/').pop(), text: async () => i.text })), configurable: true });
  input.dispatchEvent(new w.Event('change'));
  for (let i = 0; i < 200 && !root.querySelector('table, [role=alert]'); i++) await new Promise((r) => w.setTimeout(r, 0));
}

test('1 the card shows only when a sample is passed; without one the screen is as before', () => {
  const a = rig(sampleFor('dm-ckd'));
  assert.ok(a.cardButton());
  assert.equal(a.cardButton().textContent, 'Load the built-in sample');
  assert.match(a.root.querySelector('.first-run').textContent, /Sample data, synthetic/);
  const b = rig(undefined);
  assert.equal(b.root.querySelector('.first-run'), null);
  assert.equal(b.root.querySelectorAll('button').length, 1); // Clear only
});

test('2 the button gives exactly what the real loader gives for the same items', () => {
  const r = rig(sampleFor('dm-ckd'));
  r.cardButton().click();
  const real = loadFromFiles(libraryItems('dm-ckd'));
  assert.equal(real.ok, true);
  const rows = marketView(real.market).rows;
  assert.equal(r.last().loaded, true);
  assert.equal(r.last().entries, rows.length);
  assert.equal(rows.length, 22);
  assert.equal(r.root.querySelectorAll('tbody tr').length, rows.length);
  assert.equal(r.last().message, `Shared library loaded: ${rows.length} entries. Nothing has been run.`);
});

test('3 the card hides after a good load', () => {
  const r = rig(sampleFor('snake'));
  r.cardButton().click();
  assert.equal(r.last().loaded, true);
  assert.equal(r.root.querySelector('.first-run'), null);
});

test('4 the card comes back after Clear', () => {
  const r = rig(sampleFor('dm-ckd'));
  r.cardButton().click();
  r.root.querySelectorAll('button')[0].click(); // Clear is the first button once the card is gone
  assert.equal(r.last().loaded, false);
  assert.equal(r.root.querySelectorAll('tbody tr').length, 0);
  assert.ok(r.cardButton());
});

test('5 the card comes back after a refusal (tampered sample item), and nothing is loaded', () => {
  const tampered = () => libraryItems('dm-ckd').map((it, i) => (i === 3 ? { ...it, text: `${it.text} ` } : it));
  const r = rig(sampleFor('dm-ckd', tampered));
  r.cardButton().click();
  assert.equal(r.last().refused, true);
  assert.equal(r.last().loaded, false);
  assert.ok(r.root.querySelector('[role=alert]'));
  assert.ok(r.cardButton());
});

test('6 a throwing sample is a refusal, not a crash; the folder picker still works and hides the card', async () => {
  const bad = rig(sampleFor('snake', () => { throw new Error('boom'); }));
  assert.doesNotThrow(() => bad.cardButton().click());
  assert.equal(bad.last().refused, true);
  const r = rig(sampleFor('dm-ckd'));
  await pick(r.w, r.root, libraryItems('snake'));
  assert.equal(r.last().loaded, true);
  assert.equal(r.root.querySelector('.first-run'), null);
  r.handle.reset();
  assert.ok(r.cardButton());
});

test('7 on the built page, with network and storage cut, the card loads the sample library', async () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const w = new JSDOM(html, {
    runScripts: 'dangerously',
    beforeParse(win) {
      win.structuredClone = (x) => win.JSON.parse(win.JSON.stringify(x));
      win.fetch = () => { throw new Error('network is cut'); };
      for (const k of ['localStorage', 'sessionStorage', 'indexedDB']) Object.defineProperty(win, k, { get() { throw new Error(`${k} is cut`); }, configurable: true });
    },
  }).window;
  const btn = w.document.querySelector('#market .first-run button');
  assert.ok(btn, 'card is on the page');
  assert.match(w.document.querySelector('#status').textContent, /No shared library is loaded/);
  btn.click();
  assert.equal(w.document.querySelector('#status').textContent, 'Shared library loaded: 22 entries. Nothing has been run.');
  assert.equal(w.document.querySelectorAll('#market tbody tr').length, 22);
  assert.equal(w.document.querySelector('#market .first-run'), null);
});
