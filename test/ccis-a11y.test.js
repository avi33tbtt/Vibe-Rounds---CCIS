// Plan row U3.8b: automated accessibility checks on the built CCIS page (jsdom; no axe-core until D-U5 is answered).
// Real focus order, 200% zoom and screen readers are manual: Studio docs/A11Y-CHECKLIST.md. Synthetic data only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { buildApp } from '../scripts/build-app.js';

const html = buildApp();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const buttons = (d, name) => [...d.querySelectorAll('button')].filter((b) => b.textContent === name);

// The built page taken through a whole sample run, so every view has drawn its controls.
async function loaded() {
  const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, beforeParse(w) { w.structuredClone = (x) => w.JSON.parse(w.JSON.stringify(x)); } }); // jsdom lacks structuredClone; browsers have it
  const d = dom.window.document;
  const press = async (name) => { const [b] = buttons(d, name); assert.ok(b, `no button: ${name}`); b.click(); await wait(150); };
  await press('Load the built-in sample');
  await press('Load the built-in sample case');
  const pathway = d.querySelector('#select select[aria-label="Choose a pathway"]');
  pathway.value = 'dm-ckd@0.1.0';
  pathway.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  await wait(150);
  const time = d.querySelector('#run input[type=text]');
  time.value = '2026-03-10T10:00:00Z';
  time.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  await press('Run');
  return d;
}

const said = (el) => (el ? el.textContent.trim() : '');
function accessibleName(d, c) {
  const labelled = (c.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean).map((id) => said(d.getElementById(id))).join(' ').trim();
  if (labelled) return labelled;
  const aria = (c.getAttribute('aria-label') || '').trim();
  if (aria) return aria;
  const labels = [...(c.labels || [])].map(said).join(' ').trim();
  if (labels) return labels;
  return ['BUTTON', 'SUMMARY', 'A'].includes(c.tagName) ? said(c) : '';
}
const where = (c) => `${c.tagName.toLowerCase()}${c.type ? `[${c.type}]` : ''} in #${c.closest('[id]')?.id ?? '?'}`;

let doc;
const page = async () => (doc ??= await loaded());

test('0 the sample run really happened', async () => {
  const d = await page();
  assert.match(d.querySelector('#run').textContent, /Run complete/);
});

test('1 language, title, zoom not blocked, synthetic-data banner', async () => {
  const d = await page();
  assert.ok(d.documentElement.lang);
  assert.ok(d.title.trim());
  assert.doesNotMatch(d.querySelector('meta[name="viewport"]')?.getAttribute('content') ?? '', /user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*1(\.0)?\b/);
  assert.match(d.querySelector('.banner').textContent, /not for clinical use/i);
});

test('2 every input, select, textarea, button, link and summary has a name', async () => {
  const d = await page();
  const controls = [...d.querySelectorAll('input:not([type=hidden]),select,textarea,button,summary,a[href]')];
  assert.ok(controls.length > 20, `only ${controls.length} controls seen`);
  assert.deepEqual(controls.filter((c) => accessibleName(d, c) === '').map(where), []);
});

test('3 keyboard: no positive tabindex, no click-only box, no repeated id', async () => {
  const d = await page();
  assert.deepEqual([...d.querySelectorAll('[tabindex]')].filter((e) => Number(e.getAttribute('tabindex')) > 0).map(where), []);
  assert.equal(d.querySelectorAll('[onclick],div[role=button],span[role=button],a:not([href])').length, 0);
  const ids = [...d.querySelectorAll('[id]')].map((e) => e.id);
  assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), []);
});

test('4 one h1, no heading level skipped going down, focus ring never removed on screen', async () => {
  const d = await page();
  assert.equal(d.querySelectorAll('h1').length, 1);
  const skips = [];
  let last = 0;
  for (const h of d.querySelectorAll('h1,h2,h3,h4,h5,h6')) {
    const n = Number(h.tagName[1]);
    if (n > last + 1) skips.push(`h${last} to h${n} in #${h.closest('[id]')?.id ?? '?'}`);
    last = n;
  }
  assert.deepEqual(skips, []);
  const css = d.querySelector('style').textContent;
  assert.match(css, /:focus-visible\{outline:3px solid var\(--vr-focus\)/);
  assert.doesNotMatch(css.replace(/@media print\s*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, ''), /outline\s*:\s*(none|0)\s*[;}!]/);
});

test('5 status badges carry words; tables have header cells', async () => {
  const d = await page();
  const badges = [...d.querySelectorAll('.badge')];
  assert.ok(badges.length > 0);
  for (const b of badges) assert.match(b.textContent, /[A-Za-z]{2,}/);
  for (const t of d.querySelectorAll('table')) assert.ok(t.querySelector('th'), where(t));
});

test('6 status messages are announced', async () => {
  const d = await page();
  for (const sel of ['#status', '#run p[aria-live]', '#clinician [aria-live]']) {
    const e = d.querySelector(sel);
    assert.ok(e, sel);
    assert.ok(e.getAttribute('aria-live') || e.getAttribute('role') === 'status', `${sel} is not announced`);
  }
});
