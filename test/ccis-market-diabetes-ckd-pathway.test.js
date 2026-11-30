// Row 4.5g.0: the data-only pathway in the diabetes and CKD market. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadMarket, lintArtefact } from '../ccis-market.js';
import { importEnvelope } from '../ccis-import.js';
import { heldFromMarket } from '../ccis-app-import-report.js';
import { compatibilityFor, catalogueModel } from '../ccis-app-catalogue.js';
import { buildMarket, marketFiles, main as buildMain, DC_ORDER } from '../scripts/market-build.js';

const dir = new URL('../market-diabetes-ckd/', import.meta.url);
const read = (u) => readFileSync(u, 'utf8');
const EXAMPLE = new URL('../ccis/examples/diabetes-ckd/diabetes-ckd.documentation.pathway.json', import.meta.url);
const KEY = 'diabetes-ckd.documentation-path@0.1.0';
const idx = JSON.parse(read(new URL('index.json', dir)));
const market = { index: idx, files: Object.fromEntries(idx.entries.map((e) => [e.path, read(new URL(e.path, dir))])) };
const fixture = (n) => JSON.parse(read(new URL(`../ccis/fixtures/diabetes-ckd/${n}.envelope.json`, import.meta.url)));
// The shipped fixtures list no pathway as applied (they predate this row, D-309), so the test applies it to an in-memory copy.
const rows = (name) => {
  const env = fixture(name);
  env.applied.pathways = [{ id: 'diabetes-ckd.documentation-path', type: 'pathway', version: '0.1.0' }];
  const imp = importEnvelope(env, { held: heldFromMarket(market) });
  assert.equal(imp.ok, true, name);
  return catalogueModel(compatibilityFor({ market, pathwayKey: KEY, context: imp.context }).result).rows;
};

test('(1) the example passes the market screen and its references match the index', () => {
  const art = JSON.parse(read(EXAMPLE));
  assert.deepEqual(lintArtefact(art), { ok: true, findings: [] });
  const ids = new Set(idx.entries.map((e) => `${e.id}@${e.version}`));
  for (const r of art.manifest.references) assert.ok(ids.has(`${r.id}@${r.version}`), r.id);
});

test('(2) seven entries, one pathway, draft, passed', () => {
  assert.equal(idx.entries.length, 7);
  const p = idx.entries.filter((e) => e.type === 'pathway');
  assert.equal(p.length, 1);
  assert.equal(`${p[0].id}@${p[0].version}`, KEY);
  assert.equal(p[0].status, 'draft');
  assert.equal(p[0].validation.outcome, 'passed');
});

test('(3) the committed folder equals a fresh build and the snake market is unchanged', () => {
  const want = marketFiles(buildMarket('diabetes-ckd'));
  for (const [rel, text] of Object.entries(want)) assert.equal(read(new URL(rel, dir)), text, rel);
  assert.equal(buildMain(['--check']), 0);
  assert.equal(buildMain(['--set', 'diabetes-ckd', '--check']), 0);
  assert.ok(DC_ORDER.includes('diabetes-ckd.documentation.pathway.json'));
});

test('(4) loadMarket accepts the folder and the pathway checksum resolves', () => {
  const files = Object.fromEntries(Object.entries(market.files).filter(([k]) => k !== 'index.json'));
  const r = loadMarket({ indexText: read(new URL('index.json', dir)), files });
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 200));
});

test('(5) kidney context missing is incompatible and names the kidney element; the full context is compatible with limitations', () => {
  const miss = rows('failure-01-kidney-context-missing');
  assert.equal(miss[0].outcome, 'incompatible');
  assert.ok(miss[0].explanations.some((e) => e.detail.includes('ckd.kidney-function-documentation')));
  const full = rows('normal-01-targets');
  assert.equal(full[0].outcome, 'compatible-with-limitations');
  assert.notEqual(full[0].outcome, 'compatible');
});

test('(6) no threshold, target, band, dose or drug wording in the pathway', () => {
  const { exclusions, intendedUse, ...rest } = JSON.parse(read(EXAMPLE)); // the two negating fields may name what is excluded
  assert.ok(exclusions.length > 0 && intendedUse.length > 0);
  const text = JSON.stringify(rest).toLowerCase();
  for (const w of ['mg/', 'mmol/l', 'threshold:', ' dose ', 'insulin', 'metformin', 'target range']) assert.ok(!text.includes(w), w);
});
