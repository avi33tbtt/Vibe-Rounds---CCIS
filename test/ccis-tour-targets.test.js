// Row U4.13b (CCIS): for every step of the CCIS tour, the target is on the built page and the "next when" can be met, so a change to the page cannot silently break the tutorial.
// Prototype. Synthetic data only. Not for clinical use. The checker is test-side only (same rules as Studio's test/tour-targets.test.js); it does not touch the byte-copied ccis-tour-model.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import jsdom from 'jsdom';
import { checkTour, nextWhenMet } from '../ccis-tour-model.js';
import { READ_RESULT_TOUR } from '../ccis-app-read-tour.js';
import { START_HERE } from '../ccis-app-start-here-data.js';
import { buildApp } from '../scripts/build-app.js';

const { JSDOM } = jsdom;
const tick = () => new Promise((r) => setTimeout(r, 10));
// The clean built page, after its scripts have drawn the first screen (nothing loaded, nothing run).
async function builtPage() {
  const dom = new JSDOM(buildApp(), { runScripts: 'dangerously', pretendToBeVisual: true });
  await tick(); await tick();
  return dom.window.document;
}

const read = (doc, selector) => { try { return { ok: true, node: doc.querySelector(selector) }; } catch { return { ok: false, node: null }; } };
const SIMPLE = /^([a-z][a-z0-9]*)?(#[A-Za-z][\w-]*)?((?:\.[A-Za-z][\w-]*)*)$/;
// Try to make an "exists" condition true the way the page could: add a node matching its last part under the part before it. Undoes itself.
function canMakeExist(doc, selector) {
  const parts = selector.trim().split(/\s*>\s*|\s+/);
  const m = SIMPLE.exec(parts[parts.length - 1]);
  if (!m || !(m[1] || m[2] || m[3])) return false;
  const parent = parts.length > 1 ? read(doc, parts.slice(0, -1).join(' ')).node : doc.body;
  if (!parent) return false;
  const n = doc.createElement(m[1] || 'span');
  if (m[2]) n.id = m[2].slice(1);
  for (const c of (m[3] || '').split('.').filter(Boolean)) n.classList.add(c);
  parent.append(n);
  const ok = doc.querySelector(selector) !== null;
  n.remove();
  return ok;
}
// All the problems of one tour on one document, as sentences that name the step. An empty list means every step can be shown and finished.
export function tourProblems(tour, doc) {
  const c = checkTour(tour);
  if (!c.ok) return [c.sentence];
  const out = [];
  tour.steps.forEach((s, i) => {
    const at = `step ${i + 1} (${s.id})`;
    if (s.target !== null) {
      const r = read(doc, s.target);
      if (!r.ok) out.push(`${at}: the target cannot be read`); else if (!r.node) out.push(`${at}: the target is not on the page`);
    }
    const w = s.nextWhen;
    if (w.kind === 'manual') return;
    const r = read(doc, w.selector);
    if (!r.ok) return out.push(`${at}: the "next when" selector cannot be read`);
    if (nextWhenMet(doc, w)) return out.push(`${at}: the "next when" is already met on a clean page, so the step would move on by itself`);
    if (w.kind === 'exists' && !canMakeExist(doc, w.selector)) out.push(`${at}: nothing could make the "next when" true`);
    if (w.kind === 'text') {
      if (!r.node) return out.push(`${at}: the place where the text should appear is not on the page`);
      const old = r.node.textContent; r.node.textContent = w.text;
      const ok = nextWhenMet(doc, w); r.node.textContent = old;
      if (!ok) out.push(`${at}: the text could not make the "next when" true`);
    }
  });
  return out;
}

const REGISTRY = { 'read-result': READ_RESULT_TOUR };
const EXTERNAL = ['builder-pathway', 'reviewer-package']; // tours the Start here cards name that live in Studio and the EMR, not in this page

test('1. the registry in ccis-app.js is exactly the tours checked here, and every Start here card names one of them or an other-app tour', () => {
  const src = readFileSync(new URL('../ccis-app.js', import.meta.url), 'utf8');
  const line = src.split('\n').find((l) => l.startsWith('const TOURS = {'));
  assert.ok(line, 'const TOURS line not found');
  const keys = [...line.split('//')[0].matchAll(/(?:^|[{,]\s*)'?([a-z][a-z0-9-]*)'?\s*:/g)].map((m) => m[1]);
  assert.deepEqual(keys.sort(), Object.keys(REGISTRY).sort(), 'a tour was added to or removed from ccis-app.js: add it to REGISTRY in this test');
  for (const c of START_HERE.cards) assert.ok(c.tour in REGISTRY || EXTERNAL.includes(c.tour), `card ${c.id} names an unknown tour ${c.tour}`);
});

test('2. every step of the CCIS tour has its target on the built page and a "next when" that can be met', async () => {
  const doc = await builtPage();
  for (const [id, tour] of Object.entries(REGISTRY)) assert.deepEqual(tourProblems(tour, doc), [], id);
});

test('3. the checker catches a missing target, an unreadable selector, a step that moves on by itself, and a condition nothing can meet', () => {
  const doc = new JSDOM('<body><div id="a"></div><div id="later"></div><p id="t">hello</p></body>').window.document;
  const tour = (nextWhen, target = '#a') => ({ id: 'x', title: 'X', steps: [{ id: 's', text: 'Step.', target, nextWhen }] });
  const has = (t, re) => assert.match(tourProblems(t, doc).join(' | '), re);
  assert.deepEqual(tourProblems(tour({ kind: 'manual' }), doc), []);
  has(tour({ kind: 'manual' }, '#gone'), /target is not on the page/);
  has(tour({ kind: 'manual' }, 'div:nope'), /target cannot be read/);
  has(tour({ kind: 'exists', selector: 'div:nope' }), /selector cannot be read/);
  has(tour({ kind: 'exists', selector: '#a' }), /already met/);
  assert.deepEqual(tourProblems(tour({ kind: 'exists', selector: '#later .chip' }), doc), []);
  has(tour({ kind: 'exists', selector: '#nowhere .chip' }), /nothing could make/);
  assert.deepEqual(tourProblems(tour({ kind: 'text', selector: '#t', text: 'bye' }), doc), []);
  has(tour({ kind: 'text', selector: '#t', text: 'hello' }), /already met/);
  has(tour({ kind: 'text', selector: '#missing', text: 'x' }), /not on the page/);
  assert.deepEqual(tourProblems(tour({ kind: 'absent', selector: '#a' }), doc), []);
  has(tour({ kind: 'absent', selector: '#missing' }), /already met/);
  assert.equal(doc.getElementById('a') !== null && doc.getElementById('t').textContent === 'hello', true, 'the checker leaves the page as it found it');
});

test('4. breakage check: removing a target from the built page makes test 2 fail', async () => {
  const doc = await builtPage();
  doc.querySelector(READ_RESULT_TOUR.steps[1].target).remove();
  assert.match(tourProblems(READ_RESULT_TOUR, doc).join(' '), /step 2 .*target is not on the page/);
});
