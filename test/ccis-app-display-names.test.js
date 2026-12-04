// Task U2.4c: the CCIS page uses the plain display names (INTEGRATION_UX_PLAN.md Appendix A, draft until U2.2/U2.6).
// Display only: ids, refusal codes, type ids, file formats and fingerprints are unchanged. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { GLOSSARY } from '../ccis-glossary-data.js';

const ROOT = new URL('../', import.meta.url);
const html = readFileSync(new URL('index.html', ROOT), 'utf8');

// The words Appendix A replaces. Type ids and codes are not on this list (they are ids, kept on purpose).
const OLD = /\bartefacts?\b|\bartifacts?\b|\bmarket(?:place)?\b|\benvelopes?\b|\bchecksums?\b|\brun records?\b|\banalytics packages?\b|\bconcepts?\b|\bblockers?\b|\bpublish bundles?\b|\bworkspaces?\b|\binformaticians?\b/i;
// Type ids shown as option text in the draft and form screens: ids, not wording.
const ID_OPTIONS = new Set(['contextual-element', 'analytics-package', 'pathway', 'rule-pack', 'concept-package', 'guideline', 'paper']);

function visibleText(document) {
  const out = [];
  const walk = (n) => {
    if (n.nodeType === 3) { const t = n.nodeValue.replace(/\s+/g, ' ').trim(); if (t && !['SCRIPT', 'STYLE'].includes(n.parentNode.tagName)) out.push({ t, tag: n.parentNode.tagName }); return; }
    if (n.nodeType !== 1 || ['SCRIPT', 'STYLE', 'HEAD', 'TEMPLATE'].includes(n.tagName)) return;
    for (const a of ['aria-label', 'title', 'placeholder']) if (n.getAttribute(a)) out.push({ t: n.getAttribute(a), tag: `${n.tagName}[${a}]` });
    n.childNodes.forEach(walk);
  };
  walk(document.body);
  return out;
}

test('1: the first screen shows none of the old words (type ids in option lists aside)', () => {
  const w = new JSDOM(html, { runScripts: 'dangerously', beforeParse(win) { win.structuredClone = (x) => win.JSON.parse(win.JSON.stringify(x)); } }).window;
  const bad = visibleText(w.document).filter((x) => !(x.tag === 'OPTION' && ID_OPTIONS.has(x.t)) && OLD.test(x.t));
  assert.deepEqual(bad, []);
});

test('2: the first screen uses the plain names the glossary proposes', () => {
  const plain = (term) => GLOSSARY.entries.find((e) => e.term === term).plain;
  assert.equal(plain('market'), 'shared library');
  assert.equal(plain('context envelope'), 'case snapshot');
  assert.equal(plain('checksum'), 'fingerprint');
  const w = new JSDOM(html, { runScripts: 'dangerously', beforeParse(win) { win.structuredClone = (x) => win.JSON.parse(win.JSON.stringify(x)); } }).window;
  const text = w.document.body.textContent;
  assert.match(text, /Ready\. No shared library is loaded and nothing has been run\./);
  assert.match(text, /Shared library folder/);
  assert.match(text, /Case snapshot file/);
});

test('3: no fixed sentence in the page source files holds an old word (the AI prompt text is not shown, so it is left)', () => {
  const files = readdirSync(ROOT).filter((f) => /^ccis-app.*\.js$/.test(f) && f !== 'ccis-app-ai.js');
  const lit = /'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\]|\\.)*)`/g;
  const hits = [];
  for (const f of files) {
    for (const [i, line] of readFileSync(new URL(f, ROOT), 'utf8').split('\n').entries()) {
      if (/^\s*(\/\/|\*|\/\*)/.test(line)) continue;
      for (const m of line.replace(/\s\/\/.*$/, '').matchAll(lit)) {
        const s = m[1] ?? m[2];
        if (!/[A-Za-z]{3,} [A-Za-z]{2,}/.test(s)) continue; // a word list, a key or an id, not a sentence
        if (OLD.test(s.replace(/\$\{[^}]*\}/g, ''))) hits.push(`${f}:${i + 1}: ${s.slice(0, 80)}`);
      }
    }
  }
  assert.deepEqual(hits, []);
});

test('4: ids stay: refusal ids, type ids and the market code paths are untouched by the wording', () => {
  const view = readFileSync(new URL('ccis-app-draft-view.js', ROOT), 'utf8');
  const form = readFileSync(new URL('ccis-app-draft.js', ROOT), 'utf8');
  assert.match(readFileSync(new URL('ccis-app-market-view.js', ROOT), 'utf8'), /Shared library refused/); // the M-… id is shown inside Details (row U2.5d)
  assert.match(form + view, /artefactType/); // the request member name is a file-format name: never reworded
  assert.match(readFileSync(new URL('ccis-app-import-view.js', ROOT), 'utf8'), /v\.header\.version/); // header fields still read as before
});

const POINTER = 'Load the built-in sample library and sample case at the top of the page, choose a pathway and press Run to see this screen with data.';
test('5: U3.3b5 the two empty result screens keep "No run yet." and add one pointer line with no old word', () => {
  const w = new JSDOM(html, { runScripts: 'dangerously', beforeParse(win) { win.structuredClone = (x) => win.JSON.parse(win.JSON.stringify(x)); } }).window;
  for (const id of ['#results', '#clinician']) {
    const t = w.document.querySelector(id).textContent;
    assert.ok(t.includes('No run yet.'), id);
    assert.ok(t.includes(POINTER), id); // one wording in both views
  }
  assert.equal(OLD.test(POINTER), false);
});

