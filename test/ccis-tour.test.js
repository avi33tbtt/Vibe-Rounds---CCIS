// Row U4.3c: the guided-tour files in CCIS are byte copies of Studio's. Prototype. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import jsdom from 'jsdom';
import { makeDom } from '../ccis-app-dom.js';
import * as model from '../ccis-tour-model.js';
import { mountTour } from '../ccis-tour-panel.js';
import { buildApp } from '../scripts/build-app.js';

const { JSDOM } = jsdom;
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
const source = JSON.parse(readFileSync('ccis-tour-source.json', 'utf8'));
const STUDIO = process.env.STUDIO_DIR;
const code = (f) => readFileSync(f, 'utf8').split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');

test('1 the three copies match the hashes in ccis-tour-source.json', () => {
  assert.equal(source.form, 'ccis-tour-source/1');
  assert.deepEqual(Object.keys(source.files), ['ccis-design-tour.css', 'ccis-tour-model.js', 'ccis-tour-panel.js']);
  for (const [name, f] of Object.entries(source.files)) assert.equal(sha(name), f.sha256, `${name} was edited here or the source file is stale`);
});

test('2 against a Studio checkout (STUDIO_DIR) all three copies are byte for byte equal', { skip: !STUDIO || !existsSync(join(STUDIO ?? '', 'src/tour-panel.js')) }, () => {
  for (const [name, f] of Object.entries(source.files)) assert.equal(sha(name), sha(join(STUDIO, f.from)), name);
});

test('3 the copied code has no import, storage, network or inline-style use', () => {
  for (const f of ['ccis-tour-model.js', 'ccis-tour-panel.js']) assert.doesNotMatch(code(f), /^import\s|innerHTML|localStorage|sessionStorage|\bfetch\(|\.style\b|eval\(/m, f);
});

test('4 the copied panel runs here: start, Next, Escape, hostile text stays text, with the CCIS DOM helper', () => {
  const dom = new JSDOM('<body><button id="o">o</button><div id="a">A</div></body>');
  const { document } = dom.window;
  const t = mountTour({ document, el: makeDom(document).el, model, view: dom.window });
  const h = '<img src=x onerror=alert(1)>';
  assert.equal(t.start({ id: 'x', title: h, steps: [{ id: 's1', text: h, target: '#a', nextWhen: { kind: 'manual' } }, { id: 's2', text: 'Two.', target: null, nextWhen: { kind: 'manual' } }] }).ok, true);
  assert.equal(document.querySelector('.vr-tour-title').textContent, h);
  assert.equal(document.querySelector('.vr-tour img'), null);
  document.querySelectorAll('.vr-tour button')[1].click();
  assert.equal(document.querySelector('.vr-tour-step').textContent, 'Step 2 of 2');
  document.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.equal(t.isOpen(), false);
  assert.equal(t.start(null).ok, false);
});

test('5 the built CCIS page holds the tour CSS in its one inline style, the CSP hash matches, and the banner is unchanged', () => {
  const page = buildApp();
  const m = page.match(/<style>([\s\S]*?)<\/style>/);
  assert.ok(m[1].includes('.vr-tour{'));
  assert.equal((page.match(/<style>/g) ?? []).length, 1);
  assert.ok(page.includes(`style-src 'sha256-${createHash('sha256').update(m[1], 'utf8').digest('base64')}'`));
  assert.match(page, /Synthetic data only\. Not for clinical use\./);
});
