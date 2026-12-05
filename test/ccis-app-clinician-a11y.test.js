// Row 4.6e: accessibility checks of the clinician view, by script only (structure, keyboard semantics, contrast).
// No person with a screen reader has tried it (LIM-32). jsdom plus ccis-app.css. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { mountClinicianView } from '../ccis-app-clinician-view.js';
import { CLINICIAN_SENTENCES } from '../ccis-app-clinician.js';

const STATES = ['needs-data', 'indeterminate', 'conflict', 'not-applicable', 'parameter-not-enabled', 'mystery'];
const RUN = {
  ok: true,
  skipped: [{ id: 'a.b', version: '0.1.0', outcome: 'skipped', reasons: ['no data'] }],
  record: {
    status: 'completed',
    results: [
      { 'x-analytic': 'a.one', outputId: 'ok', kind: 'value', value: { amount: 5, unit: 'min' } },
      ...STATES.map((state, i) => ({ 'x-analytic': i % 2 ? 'a.two' : 'a.one', outputId: `o${i}`, kind: 'value', state, missingDataNotes: ['a note'] })),
    ],
  },
};

function mount() {
  const w = new JSDOM('<div id="r"></div>').window;
  const root = w.document.getElementById('r');
  const api = mountClinicianView({ document: w.document, root, onState: () => {} });
  return { root, api };
}

test('headings: one h2, the rest h3, none empty, none before the h2', () => {
  const m = mount();
  for (const phase of ['before', 'after']) {
    if (phase === 'after') m.api.show(RUN);
    const hs = [...m.root.querySelectorAll('h1,h2,h3,h4,h5,h6')];
    assert.equal(hs.filter((h) => h.tagName === 'H2').length, 1, phase);
    assert.equal(hs[0].tagName, 'H2', phase);
    assert.ok(hs.slice(1).length > 0 && hs.slice(1).every((h) => h.tagName === 'H3'), phase);
    assert.ok(hs.every((h) => h.textContent.trim() !== ''), phase);
  }
});

test('exactly one polite live region; the guidance is outside it; a show changes its text', () => {
  const m = mount();
  const live = m.root.querySelectorAll('[aria-live]');
  assert.equal(live.length, 1);
  assert.equal(live[0].getAttribute('aria-live'), 'polite');
  const guide = m.root.querySelector('details');
  assert.equal(live[0].contains(guide), false);
  const before = live[0].textContent;
  m.api.show(RUN);
  assert.notEqual(live[0].textContent, before);
});

test('never by colour alone: every row carries its status sentence; only known classes; no style attribute', () => {
  const m = mount();
  m.api.show(RUN);
  const rows = [...m.root.querySelectorAll('[aria-live] li')].filter((li) => li.querySelector('strong'));
  assert.equal(rows.length, 7);
  for (const li of rows) assert.ok(CLINICIAN_SENTENCES.some((s) => li.textContent.includes(s)), li.textContent);
  const classes = new Set([...m.root.querySelectorAll('[class]')].flatMap((e) => [...e.classList]));
  for (const c of classes) assert.ok(['refusal', 'muted', 'small', 'badge', 'badge-ok', 'badge-info', 'badge-warn', 'badge-bad'].includes(c), c);
  for (const b of m.root.querySelectorAll('.badge')) assert.match(b.textContent, /^\S+ \S/, 'a badge has an icon and a word');
  assert.equal(m.root.querySelectorAll('[style]').length, 0);
});

test('keyboard: the only interactive elements are native details and summary', () => {
  const m = mount();
  m.api.show(RUN);
  assert.equal(m.root.querySelectorAll('button,input,select,textarea,a,[tabindex],[role],[title],[onclick]').length, 0);
  const tags = new Set([...m.root.querySelectorAll('*')].map((e) => e.tagName.toLowerCase()));
  for (const t of tags) assert.ok(['div', 'h2', 'h3', 'p', 'details', 'summary', 'ul', 'li', 'strong', 'span'].includes(t), t);
  assert.ok(tags.has('details') && tags.has('summary'));
});

// Contrast (U3.1b: the colours now come from the shared design file ccis-design-tokens.css). WCAG formula, computed here.
const lin = (c) => { const x = c / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
const lum = (hex) => {
  let h = hex.replace('#', '');
  if (h.length === 3) h = [...h].map((x) => x + x).join('');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

test('contrast of .refusal and .muted text is at least 4.5, light and dark, from the shared tokens', () => {
  const css = readFileSync('ccis-design-tokens.css', 'utf8');
  const vars = (block) => Object.fromEntries([...block.matchAll(/--vr-([a-z-]+):(#[0-9a-f]{3,6})/g)].map((x) => [x[1], x[2]]));
  const [lightPart, darkPart] = css.split('@media (prefers-color-scheme:dark){');
  const light = vars(lightPart);
  const dark = { ...light, ...vars(darkPart.split('\n}')[0]) };
  assert.match(css, /\.refusal,\.error\{[^}]*background:var\(--vr-danger-bg\);color:var\(--vr-fg\)/);
  assert.match(css, /\.muted\{color:var\(--vr-muted\)\}/);
  assert.match(css, /body\{[^}]*background:var\(--vr-bg\)/);
  const cases = [
    ['light refusal', ratio(light.fg, light['danger-bg'])],
    ['light muted', ratio(light.muted, light.bg)],
    ['dark refusal', ratio(dark.fg, dark['danger-bg'])],
    ['dark muted', ratio(dark.muted, dark.bg)],
  ];
  for (const [name, got] of cases) assert.ok(got >= 4.5, `${name} ${got}`);
});
