// Row U3.5c: the clinician view shows a status badge on every row (jsdom). Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { mountClinicianView } from '../ccis-app-clinician-view.js';
import { statusBadge } from '../ccis-status-badge.js';

const run = (results) => ({ record: { status: 'completed', results }, skipped: [] });
const mount = () => {
  const d = new JSDOM('<main id="r"></main>').window.document;
  const v = mountClinicianView({ document: d, root: d.getElementById('r'), onState: () => {} });
  return { d, v };
};
const R = (outputId, state, extra = {}) => ({ outputId, 'x-analytic': 'a', ...(state ? { state } : {}), ...extra });

test('1 each row has a badge with icon, word and class, before its full sentence', () => {
  const { d, v } = mount();
  v.show(run([R('o1', 'needs-data'), R('o2', 'indeterminate'), R('o3', 'conflict'), R('o4', 'not-applicable'), R('o5', 'parameter-not-enabled')]));
  const spans = [...d.querySelectorAll('li > span.badge')];
  assert.deepEqual(spans.map((s) => s.textContent), ['… Needs data', '? Cannot be given', '≠ Conflict', '– Does not apply', '○ Setting off']);
  for (const [i, id] of ['needs-data', 'indeterminate', 'conflict', 'not-applicable', 'setting-off'].entries()) assert.equal(spans[i].className, statusBadge(id).cls);
});

test('2 an unknown state is an Unreadable badge and the state text is not shown', () => {
  const { d, v } = mount();
  v.show(run([R('o1', '<img onerror=x>')]));
  assert.equal(d.querySelector('span.badge').textContent, '! Unreadable');
  assert.equal(d.querySelector('img'), null);
  assert.doesNotMatch(d.getElementById('r').textContent, /onerror/);
});

test('3 a documented row has a badge and still shows its value', () => {
  const { d, v } = mount();
  v.show(run([R('o1', null, { kind: 'value', value: { amount: 5, unit: 'min' } })]));
  assert.equal(d.querySelector('span.badge').textContent, '✓ Documented');
  assert.match(d.getElementById('r').textContent, /5 min/);
});
