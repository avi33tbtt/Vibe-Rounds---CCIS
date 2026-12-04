// Task U4.2b: the built-in sample data. Node only. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { SAMPLE_DATA } from '../ccis-sample-data.js';
import { SAMPLE_LABEL, sampleSets, libraryItems, caseText, sampleInfo } from '../ccis-sample.js';
import { loadFromFiles, marketInputFromFiles } from '../ccis-app-market.js';
import { heldFromMarket, importReportView } from '../ccis-app-import-report.js';
import { importEnvelope } from '../ccis-import.js';
import { buildSampleData, moduleText, SETS } from '../scripts/build-sample.js';

const sha = (t) => createHash('sha256').update(t).digest('hex');

test('1 two labelled sets, in a fixed order', () => {
  assert.equal(SAMPLE_LABEL, 'Sample data, synthetic');
  assert.deepEqual(sampleSets().map((s) => s.id), ['snake', 'dm-ckd']);
  assert.deepEqual(sampleInfo('dm-ckd').libraryFiles, 22);
  assert.equal(sampleInfo('nothing'), null);
});

test('2 every sample library loads through the real loader, with the folder name first', () => {
  for (const { id } of sampleSets()) {
    const items = libraryItems(id);
    assert.ok(items.length > 1 && items.every((i) => i.path.split('/').length >= 2));
    const r = loadFromFiles(items);
    assert.equal(r.ok, true, `${id}: ${JSON.stringify(r.refusal ?? r)}`.slice(0, 200));
  }
  assert.deepEqual(libraryItems('nothing'), []);
});

test('3 every sample case snapshot is read by the real importer against its own library, with nothing rejected', () => {
  for (const { id } of sampleSets()) {
    const market = loadFromFiles(libraryItems(id)).market;
    const r = importEnvelope(JSON.parse(caseText(id)), { held: heldFromMarket(market) });
    assert.equal(r.ok, true, id);
    assert.equal(r.report.outcome, 'read', id);
    const v = importReportView(r);
    assert.equal(v.counts.rejected + v.counts.unmapped + v.counts.ambiguous, 0, `${id}: records were not accepted`);
    assert.ok(v.counts.accepted > 0 && v.applied.length > 0 && v.applied.every((a) => a.held), `${id}: nothing applied, or applied from outside the library`);
  }
  assert.equal(caseText('nothing'), null);
});

test('4 the snapshots hold no name, id number or free text (the EMR de-identifies them)', () => {
  for (const { id } of sampleSets()) {
    const text = caseText(id);
    assert.doesNotMatch(text, /"(patientName|mrn|dob|name|note|freeText)"\s*:/i, id);
  }
});

test('5 a tampered library file is refused by the real loader (fingerprints still guard the sample)', () => {
  const items = libraryItems('dm-ckd');
  const i = items.findIndex((x) => x.path.includes('/artefacts/'));
  const bad = items.map((x, k) => (k === i ? { ...x, text: `${x.text} ` } : x));
  assert.equal(loadFromFiles(bad).ok, false);
  assert.equal(marketInputFromFiles(items).ok, true);
});

test('6 every source file recorded at build time still has the same hash (no rebuild needed to see drift)', () => {
  assert.ok(SAMPLE_DATA.sources.length > 20);
  for (const s of SAMPLE_DATA.sources) assert.equal(sha(readFileSync(new URL(`../${s.path}`, import.meta.url), 'utf8')), s.sha256, `${s.path} changed: run node scripts/build-sample.js`);
});

test('7 a rebuild equals the committed file byte for byte', () => {
  assert.equal(moduleText(buildSampleData()), readFileSync(new URL('../ccis-sample-data.js', import.meta.url), 'utf8'));
  assert.equal(SETS.length, 2);
});

test('8 the two modules use no browser storage, network, clock, randomness or file access', () => {
  for (const f of ['ccis-sample.js', 'ccis-sample-data.js']) {
    const src = readFileSync(new URL(`../${f}`, import.meta.url), 'utf8').replace(/"(?:[^"\\]|\\.)*"/g, '""');
    assert.doesNotMatch(src, /localStorage|sessionStorage|indexedDB|fetch\(|XMLHttpRequest|WebSocket|Date\.now|new Date|Math\.random|node:fs|require\(/, f);
  }
});
