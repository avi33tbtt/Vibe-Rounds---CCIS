// Row 4.6e: hostile-string sweep of the clinician view. jsdom. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { mountClinicianView } from '../ccis-app-clinician-view.js';
import { HOSTILE, inert } from './hostile-kit.js';

function mount() {
  const w = new JSDOM('<div id="r"></div>').window;
  const root = w.document.getElementById('r');
  const states = [];
  const api = mountClinicianView({ document: w.document, root, onState: (s) => states.push(s) });
  return { root, api, states };
}

// One hand-built run with the string `s` in every field the view reads (3 results, 1 skipped, 1 omitted).
const run = (s, n = 1) => ({
  ok: true,
  skipped: [{ id: s, version: s, outcome: s, reasons: [s] }],
  record: {
    status: 'completed',
    'x-omitted': { [s]: 1 },
    results: Array.from({ length: n }, () => [
      { 'x-analytic': s, outputId: s, kind: 'value', value: { amount: 5, unit: s } },
      { 'x-analytic': s, outputId: s, kind: 'classification', value: { label: s } },
      { 'x-analytic': s, outputId: s, kind: 'value', state: 'needs-data', missingDataNotes: [s] },
    ]).flat(),
  },
});
const count = (root) => root.querySelectorAll('*').length;
const rowsOf = (root) => [...root.querySelectorAll('[aria-live] li')].filter((li) => li.querySelector('strong')).length;

test('every hostile string leaves the view inert', () => {
  for (const h of HOSTILE) {
    const m = mount();
    m.api.show(run(h));
    inert(m.root, `hostile ${h.slice(0, 20)}`);
  }
});

test('hostile text is shown as text and adds no element', () => {
  const base = mount();
  base.api.show(run('benign'));
  const baseCount = count(base.root);
  for (const h of HOSTILE) {
    const m = mount();
    m.api.show(run(h));
    assert.ok(m.root.textContent.includes(h), `text: ${h.slice(0, 20)}`);
    assert.equal(count(m.root), baseCount, `elements: ${h.slice(0, 20)}`);
  }
});

test('3000-character strings neither throw nor change the row count; the 100-row cap holds', () => {
  const long = 'x'.repeat(3000);
  const base = mount();
  base.api.show(run('benign', 50));
  const m = mount();
  assert.doesNotThrow(() => m.api.show(run(long, 50)));
  assert.equal(rowsOf(m.root), 100);
  assert.equal(rowsOf(m.root), rowsOf(base.root));
  assert.ok(m.root.textContent.includes('and 50 more'));
  assert.equal(m.states[m.states.length - 1].rows, 150);
  inert(m.root, 'long');
});

test('onState never carries a hostile string, only booleans, counts and the fixed state words', () => {
  const m = mount();
  for (const h of HOSTILE) m.api.show(run(h));
  m.api.reset();
  const allowed = ['none', 'completed', 'failed'];
  for (const s of m.states) {
    for (const v of Object.values(s)) {
      assert.ok(typeof v === 'boolean' || typeof v === 'number' || allowed.includes(v), JSON.stringify(s));
    }
  }
  const joined = m.states.map((s) => Object.values(s).join('|')).join('|');
  for (const h of HOSTILE) assert.equal(joined.includes(h), false);
});
