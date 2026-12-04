// Row U3.3b4: the first-run card on the case snapshot (import) screen. jsdom. Synthetic data only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { mountImportView } from '../ccis-app-import-view.js';
import { loadFromFiles } from '../ccis-app-market.js';
import { importEnvelope } from '../ccis-import.js';
import { heldFromMarket } from '../ccis-app-import-report.js';
import { libraryItems, caseText, sampleInfo } from '../ccis-sample.js';

const market = loadFromFiles(libraryItems('dm-ckd')).market;
const sampleFor = (text = () => caseText('dm-ckd'), info = sampleInfo('dm-ckd')) => ({ info, text });
function rig({ sample, getMarket = () => market } = {}) {
  const w = new JSDOM('<!doctype html><body><div id="r"></div></body>').window;
  const root = w.document.getElementById('r');
  const states = [];
  const handle = mountImportView({ document: w.document, root, getMarket, onState: (s) => states.push(s), sample });
  return { w, root, states, handle, button: () => root.querySelector('.first-run button'), last: () => states[states.length - 1] };
}

test('1 without a library the button says so, reads nothing, and the card stays', () => {
  const r = rig({ sample: sampleFor(), getMarket: () => null });
  r.button().click();
  assert.match(r.root.textContent, /Load a shared library first/);
  assert.equal(r.last().imported, false);
  assert.equal(r.handle.getResult(), null);
  assert.ok(r.button());
});

test('2 the result equals what the real importer gives for the same text and library', () => {
  const r = rig({ sample: sampleFor() });
  r.button().click();
  const real = importEnvelope(JSON.parse(caseText('dm-ckd')), { held: heldFromMarket(market) });
  assert.equal(real.ok, true);
  assert.deepEqual(r.handle.getResult(), real);
  assert.deepEqual(r.handle.getContext(), real.context);
  assert.equal(r.last().imported, true);
});

test('3 the sample is read with nothing rejected, unmapped or ambiguous; the card hides', () => {
  const r = rig({ sample: sampleFor() });
  r.button().click();
  const s = r.last();
  assert.equal(s.imported, true);
  assert.equal(s.rejected + s.unmapped + s.ambiguous, 0);
  assert.ok(s.accepted > 0);
  assert.equal(r.root.querySelector('.first-run'), null);
});

test('4 hostile or unreadable snapshot text stays text and is refused', () => {
  const evil = '<img src=x onerror="window.pwned=1"><script>window.pwned=1</script>';
  const r = rig({ sample: sampleFor(() => evil) });
  r.button().click();
  assert.equal(r.root.querySelectorAll('img, script').length, 0);
  assert.equal(r.last().refused, true);
  assert.ok(r.button());
  const t = rig({ sample: sampleFor(() => { throw new Error('boom'); }) });
  assert.doesNotThrow(() => t.button().click());
  assert.equal(t.last().refused, true);
});

test('5 Clear brings the card back; with no sample there is no card and the picker is unchanged', () => {
  const r = rig({ sample: sampleFor() });
  r.button().click();
  r.root.querySelectorAll('button')[0].click(); // Clear is the first button once the card is gone
  assert.equal(r.last().imported, false);
  assert.ok(r.button());
  const bare = rig({});
  assert.equal(bare.root.querySelector('.first-run'), null);
  assert.equal(bare.root.querySelectorAll('button').length, 1);
});

test('6 on the built page, with network and storage cut, the two cards load the library and then the case', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const w = new JSDOM(html, {
    runScripts: 'dangerously',
    beforeParse(win) {
      win.structuredClone = (x) => win.JSON.parse(win.JSON.stringify(x));
      win.fetch = () => { throw new Error('network is cut'); };
      for (const k of ['localStorage', 'sessionStorage', 'indexedDB']) Object.defineProperty(win, k, { get() { throw new Error(`${k} is cut`); }, configurable: true });
    },
  }).window;
  const d = w.document;
  d.querySelector('#import .first-run button').click(); // no library yet
  assert.match(d.querySelector('#status').textContent, /Load a shared library first/);
  d.querySelector('#market .first-run button').click();
  d.querySelector('#import .first-run button').click();
  assert.match(d.querySelector('#status').textContent, /^Case snapshot read: \d+ records\. Nothing has been run\.$/);
  assert.equal(d.querySelector('#import .first-run'), null);
});
