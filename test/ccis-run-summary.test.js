// Plan rows U3.7a and U3.7b: the run summary model and its print view. Synthetic data only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { importEnvelope } from '../ccis-import.js';
import { heldFromMarket } from '../ccis-app-import-report.js';
import { runForPage } from '../ccis-app-run.js';
import { runSummary, MAX_ITEMS } from '../ccis-run-summary.js';
import { mountSummaryView, PRINT_CLASS } from '../ccis-app-summary-view.js';
import { conceptLabels } from '../ccis-concept-labels.js';
import { HOSTILE, inert } from './hostile-kit.js';

const D = 'market-diabetes-ckd';
const idx = JSON.parse(readFileSync(`${D}/index.json`, 'utf8'));
const market = { index: idx, files: Object.fromEntries(idx.entries.map((e) => [e.path, readFileSync(`${D}/${e.path}`, 'utf8')])) };
const envelope = JSON.parse(readFileSync('ccis/fixtures/diabetes-ckd/normal-01-targets.envelope.json', 'utf8'));
envelope.applied.pathways = [{ id: 'diabetes-ckd.documentation-path', type: 'pathway', version: '0.1.0' }];
const { record } = runForPage({ market, pathwayKey: 'diabetes-ckd.documentation-path@0.1.0', importResult: importEnvelope(envelope, { held: heldFromMarket(market) }), evaluationTime: '2026-01-01T00:00:00Z' });

const text = (m) => [m.headline, ...m.recorded, ...m.missing, ...m.notEnabled, ...m.footer, m.note].join('\n');
function mount(print = () => {}) {
  const w = new JSDOM('<main><section id="clinician"></section></main>').window;
  const root = w.document.getElementById('clinician');
  return { w, d: w.document, root, api: mountSummaryView({ document: w.document, root, getConceptLabel: conceptLabels(market), print }) };
}

test('1 a real run gives three lists and a footer with the record id and pathway', () => {
  const m = runSummary(record, { conceptLabel: conceptLabels(market) });
  assert.equal(m.state, 'completed');
  assert.ok(m.recorded.length > 0 && m.notEnabled.length > 0);
  assert.ok(m.footer.includes(`Analysis result id: ${record.id}`));
  assert.ok(m.footer.some((l) => l.startsWith('Pathway: diabetes-ckd.documentation-path')));
});

test('2 it never adds a number the record does not hold', () => {
  const m = runSummary(record);
  const held = JSON.stringify(record);
  for (const n of text(m).match(/\d+/g) ?? []) assert.ok(held.includes(n), `number not in the record: ${n}`);
});

test('3 absent and unknown entries are listed as missing in those words, never as recorded', () => {
  const m = runSummary({ status: 'completed', snapshot: { observations: [{ concept: { id: 'a.b' }, state: 'unknown' }, { concept: { id: 'a.c' }, state: 'absent' }] }, results: [{ outputId: 'o', state: 'needs-data' }, { outputId: 'p', state: 'parameter-not-enabled' }] });
  assert.deepEqual(m.recorded, []);
  assert.deepEqual(m.missing, ['a.b: recorded as unknown', 'a.c: recorded as absent', 'o: Needs data']);
  assert.deepEqual(m.notEnabled, ['p: Setting off']);
});

test('4 none, failed and long lists', () => {
  assert.equal(runSummary(undefined).state, 'none');
  assert.equal(runSummary({ status: 'failed' }).state, 'failed');
  const many = Array.from({ length: MAX_ITEMS + 5 }, (_, i) => ({ concept: { id: `c.k${i}` } }));
  assert.equal(runSummary({ status: 'completed', snapshot: { observations: many } }).recorded.length, MAX_ITEMS + 1);
});

test('5 hostile text stays text', () => {
  for (const bad of HOSTILE) {
    const m = mount();
    m.api.show({ id: bad, status: 'completed', package: { id: bad, version: bad }, snapshot: { observations: [{ concept: { id: bad }, state: bad }] }, results: [{ outputId: bad, state: 'needs-data', missingDataNotes: [bad] }], parameters: [{ id: bad, enabled: false }] });
    inert(m.root, "summary");
  }
});

test('6 Print summary marks the page, prints, and the mark goes after printing; reset clears', () => {
  let printed = 0;
  const m = mount(() => { printed += 1; });
  m.api.show(record);
  m.root.querySelector('button').click();
  assert.deepEqual([printed, m.d.body.classList.contains(PRINT_CLASS)], [1, true]);
  m.w.dispatchEvent(new m.w.Event('afterprint'));
  assert.equal(m.d.body.classList.contains(PRINT_CLASS), false);
  m.api.reset();
  assert.equal(m.root.textContent, '');
});
