// Row U4.8b: the term-help files in CCIS are byte copies of Studio's, wired to the CCIS headings. Prototype. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import jsdom from 'jsdom';
import { makeDom } from '../ccis-app-dom.js';
import * as model from '../ccis-term-help-model.js';
import { mountTermHelp } from '../ccis-term-help-panel.js';
import { GLOSSARY, describe } from '../ccis-glossary-data.js';
import { TERM_HELP } from '../ccis-glossary-help-data.js';
import { buildApp } from '../scripts/build-app.js';

const { JSDOM } = jsdom;
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
const source = JSON.parse(readFileSync('ccis-term-help-source.json', 'utf8'));
const STUDIO = process.env.STUDIO_DIR;
const code = (f) => readFileSync(f, 'utf8').split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
const tick = () => new Promise((r) => setTimeout(r, 10));

test('1 the three copies match the hashes in ccis-term-help-source.json', () => {
  assert.equal(source.form, 'ccis-term-help-source/1');
  assert.deepEqual(Object.keys(source.files), ['ccis-design-term-help.css', 'ccis-term-help-model.js', 'ccis-term-help-panel.js']);
  for (const [name, f] of Object.entries(source.files)) assert.equal(sha(name), f.sha256, `${name} was edited here or the source file is stale`);
});

test('2 against a Studio checkout (STUDIO_DIR) all three copies are byte for byte equal', { skip: !STUDIO || !existsSync(join(STUDIO ?? '', 'src/term-help-panel.js')) }, () => {
  for (const [name, f] of Object.entries(source.files)) assert.equal(sha(name), sha(join(STUDIO, f.from)), name);
});

test('3 the copied code has no import, storage, network, inline-style use or innerHTML', () => {
  for (const f of ['ccis-term-help-model.js', 'ccis-term-help-panel.js']) assert.doesNotMatch(code(f), /^import\s|innerHTML|localStorage|sessionStorage|\bfetch\(|\.style\b|eval\(/m, f);
});

test('4 every heading choice is valid and every term is in the CCIS glossary', () => {
  assert.equal(model.checkTermHelpItems(TERM_HELP).ok, true);
  for (const it of TERM_HELP) assert.equal(model.helpContent(describe(GLOSSARY, it.term)).ok, true, it.term);
});

test('5 the copied panel runs here with the CCIS DOM helper and the CCIS glossary; hostile text stays text', () => {
  const dom = new JSDOM('<body><main id="m"><section id="market"><h2>Shared library</h2></section></main></body>');
  const { document } = dom.window;
  const root = document.getElementById('m');
  const r = mountTermHelp({ document, el: makeDom(document).el, root, items: TERM_HELP, describe: (n) => describe(GLOSSARY, n), model, view: dom.window });
  assert.equal(r.ok, true);
  const b = root.querySelector('#market button[data-term-help]');
  b.click();
  const want = describe(GLOSSARY, 'market');
  assert.equal(root.querySelector('.vr-term-help strong').textContent, want.title);
  assert.equal(want.title, 'shared library');
  document.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.equal(root.querySelector('.vr-term-help'), null);
  assert.equal(document.activeElement, b);
  const evil = '<img src=x onerror=alert(1)>';
  const d2 = new JSDOM('<body><main id="m"><h2>x</h2></main></body>').window;
  const root2 = d2.document.getElementById('m');
  mountTermHelp({ document: d2.document, el: makeDom(d2.document).el, root: root2, items: [{ selector: 'h2', term: 'x' }], describe: () => ({ title: evil, term: evil, meaning: evil, example: evil, seeAlso: [evil] }), model, view: d2 });
  root2.querySelector('button').click();
  assert.equal(root2.querySelector('img'), null);
  assert.equal(root2.querySelectorAll('[onerror]').length, 0);
});

test('6 on the built page the section headings get a working "?"; one style, no network', async () => {
  const html = buildApp();
  const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true });
  await tick(); await tick();
  const { document } = dom.window;
  for (const id of ['market', 'import', 'pathfilter', 'results']) assert.ok(document.querySelector(`#${id} button[data-term-help]`), id);
  const b = document.querySelector('#market button[data-term-help]');
  b.click();
  assert.match(document.querySelector('#market .vr-term-help').textContent, /shared library/i);
  assert.equal(document.querySelectorAll('style').length, 1);
  assert.match(html, /\.vr-term-btn/);
});
