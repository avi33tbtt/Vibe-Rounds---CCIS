// Row 4.6a: the pure clinician model. Node only. Real DM/CKD market and real expected files. Synthetic data only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { importEnvelope } from '../ccis-import.js';
import { heldFromMarket } from '../ccis-app-import-report.js';
import { runForPage } from '../ccis-app-run.js';
import { clinicianModel, CLINICIAN_SENTENCES } from '../ccis-app-clinician.js';

const D = 'market-diabetes-ckd';
const idx = JSON.parse(readFileSync(`${D}/index.json`, 'utf8'));
const market = { index: idx, files: Object.fromEntries(idx.entries.map((e) => [e.path, readFileSync(`${D}/${e.path}`, 'utf8')])) };
const live = (n) => {
  const e = JSON.parse(readFileSync(`ccis/fixtures/diabetes-ckd/${n}.envelope.json`, 'utf8'));
  e.applied.pathways = [{ id: 'diabetes-ckd.documentation-path', type: 'pathway', version: '0.1.0' }];
  return runForPage({ market, pathwayKey: 'diabetes-ckd.documentation-path@0.1.0', importResult: importEnvelope(e, { held: heldFromMarket(market) }), evaluationTime: '2026-01-01T00:00:00Z' });
};
const expected = (p) => ({ ok: true, record: { status: 'completed', results: JSON.parse(readFileSync(p, 'utf8')).results }, skipped: [] });
const statuses = (m) => m.rows.map((r) => `${r.outputId}:${r.status}`).join(' ');
const rec = (results, extra = {}) => ({ ok: true, record: { status: 'completed', results, ...extra }, skipped: [] });
const res = (o) => ({ 'x-analytic': 'a', outputId: 'o', kind: 'value', ...o });

test('normal-01-targets: documented rows keep their text; the window row is setting-off', () => {
  const m = clinicianModel(live('normal-01-targets'));
  assert.equal(m.state, 'completed');
  assert.equal(statuses(m), 'sampleGap:documented sampleOrder:documented sampleWithinWindow:setting-off documentedFactCount:documented creatinineUmolL:documented glucoseMgdL:documented');
  assert.equal(m.rows[0].shown, '150 min');
  assert.equal(m.rows[1].shown, 'hba1c-first');
  assert.equal(m.rows[5].shown, '90 mg/dL');
  assert.equal(m.headline, '6 results: 5 documented, 0 need data, 0 cannot be given.');
});

test('failure-01: a missing kidney context is indeterminate with its note, never a count', () => {
  const m = clinicianModel(expected('ccis/fixtures/diabetes-ckd/failure-01-kidney-context-missing.expected.json'));
  assert.equal(statuses(m), 'sampleGap:indeterminate sampleOrder:indeterminate sampleWithinWindow:setting-off documentedFactCount:indeterminate creatinineUmolL:indeterminate glucoseMgdL:documented');
  assert.equal(m.counts.indeterminate, 4);
  assert.match(m.rows[0].why[0], /kidney context is missing/);
  assert.equal(m.rows[3].shown, 'No value shown.');
});

test('a conflict state gives conflict rows; a table is documented as a row count', () => {
  const m = clinicianModel(expected('ccis/fixtures/snake/conflicting/conflicting-01-antivenom-before-bite.expected.json'));
  assert.equal(m.counts.conflict, 2);
  assert.equal(m.rows[0].statusText, 'The record holds conflicting entries.');
  assert.equal(m.rows[2].status, 'documented');
  assert.equal(m.rows[2].shown, 'Table: 1 rows.');
});

test('out-of-scope-01 gives needs-data rows; a not-applicable state gives not-applicable', () => {
  const m = clinicianModel(live('out-of-scope-01-hba1c-not-performed'));
  assert.equal(statuses(m), 'sampleGap:needs-data sampleOrder:needs-data sampleWithinWindow:setting-off documentedFactCount:documented creatinineUmolL:documented glucoseMgdL:documented');
  assert.equal(m.counts.needsData, 2);
  assert.equal(m.rows[0].shown, 'No value shown.');
  const n = clinicianModel(rec([res({ state: 'not-applicable' })]));
  assert.equal(n.rows[0].status, 'not-applicable');
  assert.equal(n.counts.notApplicable, 1);
});

test('a setting-off result shows no value even if one is present', () => {
  const m = clinicianModel(rec([res({ state: 'parameter-not-enabled', value: { amount: 5, unit: 'min' } })]));
  assert.equal(m.rows[0].status, 'setting-off');
  assert.equal(m.rows[0].shown, 'No value shown.');
});

test('an unknown state is unreadable; a stateless result with no value is unreadable; none and failed give fixed sentences', () => {
  const m = clinicianModel(rec([res({ state: 'weird', value: { amount: 1, unit: 'min' } }), res({ outputId: 'p', value: null })]));
  assert.deepEqual(m.rows.map((r) => r.status), ['unreadable', 'unreadable']);
  assert.equal(m.rows[0].shown, 'No value shown.');
  assert.equal(m.rows[0].statusText, 'Not displayed: unknown result state.');
  assert.equal(clinicianModel(undefined).headline, 'No run yet.');
  const f = clinicianModel({ ok: true, record: { status: 'failed' } });
  assert.equal(f.state, 'failed');
  assert.equal(f.headline, 'The run failed. No results.');
  assert.deepEqual(f.rows, []);
});

test('same input gives byte-identical output, input unchanged, counts sum to rows; skipped and omitted listed', () => {
  const input = rec([res({ state: 'needs-data' }), res({ outputId: 'q', value: { amount: 2, unit: '1' } })], { 'x-omitted': { zed: 1 } });
  input.skipped = [{ id: 'k', version: '0.1.0', outcome: 'needs-data', reasons: ['r1', 'r2'] }];
  const before = JSON.stringify(input);
  const a = JSON.stringify(clinicianModel(input));
  assert.equal(a, JSON.stringify(clinicianModel(input)));
  assert.equal(JSON.stringify(input), before);
  const m = JSON.parse(a);
  assert.equal(Object.values(m.counts).reduce((x, y) => x + y, 0), m.rows.length);
  assert.deepEqual(m.missing, [{ id: 'k', version: '0.1.0', reason: 'needs-data: r1, r2' }, { id: 'zed', version: '', reason: 'omitted' }]);
});

test('source scan: no DOM, clock, network, eval, one import; no verdict, colour or threshold words', () => {
  const src = readFileSync('ccis-app-clinician.js', 'utf8');
  for (const w of ['document', 'window', 'fetch', 'localStorage', 'Date', 'Math.random', 'innerHTML', 'eval']) assert.equal(new RegExp(`\\b${w}\\b`).test(src.replace(/\/\/.*$/gm, '')), false, w);
  assert.deepEqual([...src.matchAll(/^import .* from '(.*)';$/gm)].map((m) => m[1]), ['./ccis-app-results.js', './ccis-status-words.js']);
  const bad = /\b(normal|abnormal|high|low|overdue|due|good|poor|risk|alert|red|green|amber|yellow|orange|blue)\b/i;
  assert.equal(bad.test(src.replace(/\/\/.*$/gm, '')), false);
  for (const s of CLINICIAN_SENTENCES) assert.equal(bad.test(s), false, s);
});
