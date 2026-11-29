import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { mountPathwayFilterView } from '../ccis-app-pathway-filter-view.js';

// Prototype. Synthetic data only. Not for clinical use. Ecosystem row E3 (ED-133).
function mount() {
  const w = new JSDOM('<div id="r"></div>').window;
  const states = [];
  const api = mountPathwayFilterView({ document: w.document, root: w.document.getElementById('r'), onState: (s) => states.push(s) });
  const d = w.document;
  return { w, d, api, last: () => states[states.length - 1], text: () => d.getElementById('r').textContent, details: () => [...d.querySelectorAll('details')] };
}
const row = (id, filter, over = {}) => ({ id, version: '0.1.0', listed: 'optional', inputs: ['a.b.c'], missing: [], filter, staticOutcome: 'compatible', reasons: [], ...over });
const result = (rows) => ({ ok: true, pathway: { id: 'p.x', version: '0.2.0' }, concepts: ['a.b.c', 'a.b.d'], rows });
const THREE = () => result([row('one', 'fits'), row('two', 'partial', { missing: ['a.b.d'], listed: null }), row('three', 'no-overlap', { staticOutcome: 'incompatible' })]);

test('1: start state shows the fixed sentence and nothing is shown', () => {
  const { text, last } = mount();
  assert.match(text(), /No pathway chosen yet\./);
  assert.equal(last().shown, false);
});

test('2: showSentence draws one refusal paragraph and reset clears it', () => {
  const { api, d, last, text } = mount();
  api.showSentence('Choose a pathway first.');
  assert.equal(d.querySelectorAll('p.refusal').length, 1);
  assert.equal(d.querySelector('p.refusal').textContent, 'Choose a pathway first.');
  assert.equal(last().shown, false);
  api.reset();
  assert.equal(d.querySelectorAll('p.refusal').length, 0);
  assert.match(text(), /No pathway chosen yet\./);
});

test('3: three rows draw three details with hand-written summaries and the count line', () => {
  const { api, details, text, last } = mount();
  api.show(THREE());
  assert.deepEqual(details().map((x) => x.querySelector('summary').textContent), ['one 0.1.0: Inputs line up, Compatible', 'two 0.1.0: Some inputs missing, Compatible', 'three 0.1.0: No inputs line up, Incompatible']);
  assert.match(text(), /Pathway p\.x 0\.2\.0: 2 concepts, 3 analytics packages\./);
  assert.match(text(), /Listed by the pathway as optional\./);
  assert.match(text(), /Not listed by the pathway\./);
  assert.equal(last().rows, 3);
});

test('4: the filter hides rows that do not match and All shows them again', () => {
  const { api, d, details, last, w } = mount();
  api.show(THREE());
  const sel = d.querySelector('select');
  sel.value = 'fits'; sel.dispatchEvent(new w.Event('change'));
  assert.deepEqual(details().map((x) => x.hidden), [false, true, true]);
  assert.deepEqual([last().visible, last().filter], [1, 'fits']);
  sel.value = 'all'; sel.dispatchEvent(new w.Event('change'));
  assert.deepEqual(details().map((x) => x.hidden), [false, false, false]);
  assert.equal(last().visible, 3);
});

test('5: hostile strings stay text: no img, script or handler node', () => {
  const { api, d, text } = mount();
  const bad = '<img src=x onerror=1>';
  api.show({ ok: true, pathway: { id: bad, version: '"><script>1</script>' }, concepts: [bad], rows: [row(bad, 'fits', { version: bad, inputs: [bad], missing: ['"><script>x</script>'], reasons: [{ reason: bad, meaning: '<b>m</b>' }] })] });
  assert.equal(d.querySelectorAll('img, script, b, [onerror]').length, 0);
  assert.ok(text().includes(bad));
});

test('6: 60 reasons show 50 and "and 10 more"', () => {
  const { api, d } = mount();
  api.show(result([row('r', 'fits', { reasons: Array.from({ length: 60 }, (_, i) => ({ reason: `CMP-1-${i}`, meaning: 'm' })) })]));
  const items = [...d.querySelectorAll('details li')].map((li) => li.textContent);
  assert.equal(items.filter((t) => t.startsWith('CMP-1-')).length, 50);
  assert.ok(items.includes('and 10 more'));
});

test('7: unknown filter and outcome read as Unrecognised, never as lining up, and only show under All', () => {
  const { api, d, details, text, w } = mount();
  api.show(result([row('odd', 'weird', { staticOutcome: 'nonsense' })]));
  assert.equal(details()[0].querySelector('summary').textContent, 'odd 0.1.0: Unrecognised, Unrecognised');
  assert.equal(/line up/.test(details()[0].querySelector('summary').textContent), false);
  const sel = d.querySelector('select');
  sel.value = 'fits'; sel.dispatchEvent(new w.Event('change'));
  assert.equal(details()[0].hidden, true);
  assert.ok(text().length > 0);
});

test('8: no run wording, nothing hidden at first draw, banner present, no inline handlers', () => {
  const { api, d, details, text } = mount();
  api.show(THREE());
  assert.equal(/can be run/i.test(text()), false);
  assert.equal(details().some((x) => x.hidden), false);
  assert.match(text(), /Preview\. Prototype, synthetic data only/);
  assert.equal(d.querySelectorAll('[onclick], [onchange], [onerror]').length, 0);
});
