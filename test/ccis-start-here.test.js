// Row U4.1b: the "Start here" cards in CCIS. One byte copy from Studio, CCIS data and view. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import jsdom from 'jsdom';
import { checkCards, startCards } from '../ccis-start-here-model.js';
import { mountStartHere } from '../ccis-app-start-here-view.js';
import { START_HERE } from '../ccis-app-start-here-data.js';
import { buildApp } from '../scripts/build-app.js';

const { JSDOM } = jsdom;
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
const source = JSON.parse(readFileSync('ccis-start-here-source.json', 'utf8'));
const STUDIO = process.env.STUDIO_DIR;
const setup = () => { const dom = new JSDOM('<body><div id="r"></div></body>'); return { dom, document: dom.window.document, root: dom.window.document.getElementById('r') }; };

test('1 the copy matches the hash in ccis-start-here-source.json', () => {
  assert.equal(source.form, 'ccis-start-here-source/1');
  assert.deepEqual(Object.keys(source.files), ['ccis-start-here-model.js']);
  assert.equal(sha('ccis-start-here-model.js'), source.files['ccis-start-here-model.js'].sha256, 'edited here or the source file is stale');
});

test('2 against a Studio checkout (STUDIO_DIR) the copy is byte for byte equal', { skip: !STUDIO || !existsSync(join(STUDIO ?? '', 'src/start-here-model.js')) }, () => {
  assert.equal(sha('ccis-start-here-model.js'), sha(join(STUDIO, 'src/start-here-model.js')));
});

test('3 the CCIS data is valid, holds the three cards in order, and every link points at a real section of the page', () => {
  assert.deepEqual(checkCards(START_HERE), { ok: true });
  assert.deepEqual(START_HERE.cards.map((c) => c.id), ['clinician', 'builder', 'reviewer']);
  const page = new JSDOM(buildApp()).window.document;
  for (const c of startCards(START_HERE).cards) assert.ok(page.querySelector(c.href), c.href);
  assert.doesNotMatch(JSON.stringify(START_HERE), /\d+\s?(mg|mmol|%)|should (give|start|stop)|recommend/i);
});

test('4 cards, links, "not ready" text and no button when no tour is ready; a ready tour calls onTour', () => {
  const { document, root } = setup();
  mountStartHere({ document, root, config: START_HERE, ready: [], onTour() {} });
  assert.equal(root.querySelectorAll('[data-card]').length, 3);
  assert.equal(root.querySelectorAll('button').length, 0);
  assert.equal(root.querySelectorAll('.muted').length, 3);
  const got = [];
  mountStartHere({ document, root, config: START_HERE, ready: ['builder-pathway'], onTour: (id) => got.push(id) });
  root.querySelector('button').click();
  assert.deepEqual(got, ['builder-pathway']);
});

test('5 hostile title and sentence stay text; a script link or bad card draws one sentence and no cards', () => {
  const { dom, document, root } = setup();
  const h = '<img src=x onerror=alert(1)><script>window.__x=1</script>';
  mountStartHere({ document, root, config: { cards: [{ id: 'a', title: h, summary: h, section: 'market', tour: null }] } });
  assert.equal(root.querySelector('h3').textContent, h);
  assert.equal(root.querySelector('img'), null);
  assert.equal(root.querySelector('script'), null);
  assert.equal(dom.window.__x, undefined);
  assert.equal(root.querySelectorAll('[onerror],[onclick],[style]').length, 0);
  const r = mountStartHere({ document, root, config: { cards: [{ id: 'a', title: 'T', summary: 'S', section: 'javascript:alert(1)', tour: null }] } });
  assert.equal(r.ok, false);
  assert.equal(root.querySelectorAll('[data-card]').length, 0);
  assert.doesNotMatch(root.textContent, /javascript/);
  assert.equal(startCards({ cards: [{ id: 'a', title: 'T', summary: 'S' }] }).ok, false, 'a missing link or tour is refused');
});

test('6 on the built page the cards show, the four-step bar is unchanged, the start area is not a section, and the banner is kept', () => {
  const dom = new JSDOM(buildApp(), { runScripts: 'dangerously' });
  const { document } = dom.window;
  assert.equal(document.querySelectorAll('#start-here [data-card]').length, 3);
  assert.equal(document.querySelectorAll('#shell-steps a').length, 4);
  assert.equal(document.querySelector('#start-here').tagName, 'DIV');
  assert.match(buildApp(), /Synthetic data, prototype, not for clinical use\./);
});
