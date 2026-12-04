// Row U3.3b1: the shared first-run card. jsdom, no page. Synthetic data only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { makeDom } from '../ccis-app-dom.js';
import { firstRunCard } from '../ccis-app-first-run.js';
import { sampleInfo } from '../ccis-sample.js';

const doc = () => new JSDOM('<!doctype html><body></body>').window.document;
const SENTENCE = 'New here? Load the built-in sample to look around.';

test('1 the card holds one sentence, the sample label and one primary button', () => {
  const { el } = makeDom(doc());
  const card = firstRunCard({ el, sample: sampleInfo('dm-ckd'), sentence: SENTENCE, buttonText: 'Load the built-in sample', onLoad() {} });
  const ps = card.querySelectorAll('p');
  assert.equal(ps.length, 2);
  assert.equal(ps[0].textContent, SENTENCE);
  assert.equal(ps[1].textContent, 'Sample data, synthetic');
  const buttons = card.querySelectorAll('button');
  assert.equal(buttons.length, 1);
  assert.equal(buttons[0].textContent, 'Load the built-in sample');
  assert.equal(buttons[0].type, 'button');
  assert.equal(buttons[0].className, 'primary');
});

test('2 a click calls onLoad once; a missing onLoad does nothing and does not throw', () => {
  const { el } = makeDom(doc());
  let n = 0;
  const card = firstRunCard({ el, sample: sampleInfo('snake'), sentence: SENTENCE, buttonText: 'Go', onLoad: () => { n += 1; } });
  card.querySelector('button').click();
  assert.equal(n, 1);
  const bare = firstRunCard({ el, sample: sampleInfo('snake'), sentence: SENTENCE, buttonText: 'Go' });
  assert.doesNotThrow(() => bare.querySelector('button').click());
});

test('3 no sample (missing, unknown id, wrong shape) gives no card', () => {
  const { el } = makeDom(doc());
  for (const sample of [undefined, null, sampleInfo('no-such-id'), 'x', 7, {}, { label: 3 }]) {
    assert.equal(firstRunCard({ el, sample, sentence: SENTENCE, buttonText: 'Go', onLoad() {} }), null);
  }
});

test('4 hostile strings stay text: no element, attribute or class comes from them', () => {
  const d = doc();
  const { el } = makeDom(d);
  const evil = '<img src=x onerror="window.pwned=1"><script>window.pwned=1</script>';
  const card = firstRunCard({ el, sample: { label: evil }, sentence: evil, buttonText: evil, onLoad() {} });
  d.body.append(card);
  assert.equal(d.querySelectorAll('img, script').length, 0);
  assert.equal(card.querySelectorAll('*').length, 3); // exactly the two paragraphs and the button
  assert.equal(card.textContent.includes(evil), true);
  assert.equal(d.defaultView.pwned, undefined);
});

test('5 the module reads no storage, network, clock or randomness and sets no inline handler', () => {
  const src = readFileSync(new URL('../ccis-app-first-run.js', import.meta.url), 'utf8').replace(/^\s*\/\/.*$/gm, '');
  for (const word of ['localStorage', 'sessionStorage', 'indexedDB', 'fetch(', 'XMLHttpRequest', 'Date.now', 'new Date', 'Math.random', 'innerHTML', 'onclick', 'setAttribute']) {
    assert.equal(src.includes(word), false, word);
  }
});
