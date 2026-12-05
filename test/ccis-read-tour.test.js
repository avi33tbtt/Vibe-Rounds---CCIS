// Row U4.7: the CCIS tour "How to read a result". Prototype. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import jsdom from 'jsdom';
import { checkTour } from '../ccis-tour-model.js';
import { READ_RESULT_TOUR } from '../ccis-app-read-tour.js';
import { GUIDANCE } from '../ccis-app-guidance.js';
import { statusById } from '../ccis-status-words.js';
import { START_HERE } from '../ccis-app-start-here-data.js';
import { buildApp } from '../scripts/build-app.js';

const { JSDOM } = jsdom;
const tick = () => new Promise((r) => setTimeout(r, 10));
const guidance = GUIDANCE.sections.flatMap((s) => s.items);

test('1 the tour is valid, has six steps, and the clinician card starts it', () => {
  assert.deepEqual(checkTour(READ_RESULT_TOUR), { ok: true });
  assert.equal(READ_RESULT_TOUR.steps.length, 6);
  assert.equal(START_HERE.cards[0].tour, READ_RESULT_TOUR.id);
});

test('2 the step text is built from the guidance and the shared status words: every sentence is one of theirs', () => {
  const known = new Set([...guidance, ...['needs-data', 'indeterminate'].map((i) => `${statusById(i).label}: ${statusById(i).meaning}`)]);
  for (const s of READ_RESULT_TOUR.steps.slice(1)) {
    // split on the sentence ends of the source lines: each piece joined back must be a known line
    const rest = [...known].reduce((t, k) => t.split(k).join('|'), s.text).split('|').map((x) => x.trim()).filter(Boolean);
    assert.deepEqual(rest, [], `${s.id} holds a sentence that is not from the guidance`);
  }
});

test('3 the key messages are there: missing is not absent, no verdict, needs data vs cannot be given', () => {
  const all = READ_RESULT_TOUR.steps.map((s) => s.text).join(' ');
  assert.match(all, /missing entry is not read as a negative finding/i);
  assert.match(all, /no verdict, score or grading/i);
  assert.match(all, /Needs data:/);
  assert.match(all, /Cannot be given:/);
});

test('4 no figure, threshold, dose or advice words in the tour', () => {
  const all = JSON.stringify(READ_RESULT_TOUR);
  assert.doesNotMatch(all, /\d/);
  assert.doesNotMatch(all.replace('It is not a recommendation and not decision support.', ''), /\b(mg|mmol|dose|recommend|should|treat)/i); // the one guidance sentence that denies advice is allowed
  assert.doesNotMatch(all, /artefact|checksum|envelope|run record/i);
});

test('5 on the built page every target exists, the card starts the tour, six steps, Done closes it, nothing is stored', async () => {
  const dom = new JSDOM(buildApp(), { runScripts: 'dangerously', pretendToBeVisual: true });
  await tick(); await tick();
  const { document } = dom.window;
  for (const s of READ_RESULT_TOUR.steps) assert.ok(document.querySelector(s.target), s.id);
  const btn = document.querySelector('[data-card="clinician"] button');
  assert.ok(btn);
  assert.equal(document.querySelectorAll('[data-card] button').length, 1);
  assert.equal(document.querySelectorAll('[data-card] .muted').length, 2);
  btn.click();
  const panel = () => document.querySelector('.vr-tour');
  assert.equal(document.querySelector('.vr-tour-title').textContent, 'How to read a result');
  for (let i = 1; i <= 6; i += 1) {
    assert.equal(document.querySelector('.vr-tour-step').textContent, `Step ${i} of 6`);
    [...panel().querySelectorAll('button')].find((b) => /Next|Done/.test(b.textContent)).click();
  }
  assert.equal(panel(), null);
  assert.equal(document.querySelector('.vr-tour-target'), null);
  assert.doesNotMatch(readFileSync('ccis-app-read-tour.js', 'utf8'), /localStorage|sessionStorage|fetch\(/); // nothing is stored (D-U3)
});
