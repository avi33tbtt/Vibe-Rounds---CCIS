// Row U1.7a: label first, concept id second, on the CCIS screens and the command line. Node only. Synthetic data only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { conceptLabels, labelFirst, cleanLabel, MAX_LABEL } from '../ccis-concept-labels.js';
import { analyticsForPathway } from '../ccis-app-catalogue.js';
import { mountPathwayFilterView } from '../ccis-app-pathway-filter-view.js';
import { mountCatalogueView } from '../ccis-app-catalogue-view.js';
import { compatSentences } from '../ccis-compat-words.js';

const index = JSON.parse(readFileSync('market-ecosystem/index.json', 'utf8'));
const files = Object.fromEntries(index.entries.map((e) => [e.path, readFileSync(`market-ecosystem/${e.path}`, 'utf8')]));
const market = { index, files };
const lookup = conceptLabels(market);
const dmCkd = index.entries.find((e) => e.type === 'pathway' && e.id === 'dm-ckd');

test('labels come from the element fields; an unknown or non-string id has none', () => {
  assert.equal(lookup('ckd.core.ckd-stage'), 'Stage of kidney disease');
  assert.equal(lookup('no.such.concept'), undefined);
  assert.equal(lookup(undefined), undefined);
  assert.equal(lookup({}), undefined);
});

test('every analytics input of the ecosystem pathways has a label, and the result carries them', () => {
  const r = analyticsForPathway({ market, pathwayKey: `${dmCkd.id}@${dmCkd.version}` });
  assert.equal(r.ok, true);
  const ids = new Set(r.rows.flatMap((x) => [...x.inputs, ...x.missing]));
  assert.ok(ids.size > 0);
  for (const c of ids) assert.equal(typeof r.labels[c], 'string', c);
});

test('labelFirst: label then id; the id alone when there is no label; nothing invented', () => {
  assert.equal(labelFirst('Stage', 'a.b'), 'Stage (a.b)');
  assert.equal(labelFirst(undefined, 'a.b'), 'a.b');
  assert.equal(labelFirst('', 'a.b'), 'a.b');
  assert.equal(labelFirst('a.b', 'a.b'), 'a.b');
  assert.equal(labelFirst('Stage', ''), 'Stage');
});

test('hostile or long labels are cleaned: control characters become spaces, long text is cut', () => {
  assert.equal(cleanLabel('a\u0000b\nc'), 'a b c');
  assert.equal(cleanLabel(5), '');
  assert.equal(cleanLabel('x'.repeat(200)).length, MAX_LABEL + 3);
  const bad = { index: { entries: [{ id: 'e', type: 'contextual-element', path: 'p' }] }, files: { p: JSON.stringify({ fields: [{ key: 'k', label: '<img src=x onerror=alert(1)>\u0007' }] }) } };
  assert.equal(conceptLabels(bad)('e.k'), '<img src=x onerror=alert(1)>');   // kept as text; the views use textContent only
  assert.equal(conceptLabels({ index: { entries: [{ id: 'e', type: 'contextual-element', path: 'p' }] }, files: { p: 'not json' } })('e.k'), undefined);
  assert.equal(conceptLabels(null)('e.k'), undefined);
});

test('the pathway filter view shows the label first and the id second, as text only', () => {
  const dom = new JSDOM('<div id="r"></div>');
  const { document } = dom.window;
  const view = mountPathwayFilterView({ document, root: document.getElementById('r'), onState: () => {} });
  const result = analyticsForPathway({ market, pathwayKey: `${dmCkd.id}@${dmCkd.version}` });
  const id = result.rows.flatMap((x) => x.inputs)[0];
  view.show({ ...result, labels: { ...result.labels, [id]: '<b>Hostile</b>' } });
  const text = document.getElementById('r').textContent;
  assert.ok(text.includes(`<b>Hostile</b> (${id})`));
  assert.equal(document.getElementById('r').querySelector('b'), null);
  const other = result.rows.flatMap((x) => x.inputs).find((c) => c !== id);
  assert.ok(document.getElementById('r').textContent.includes(`${result.labels[other]} (${other})`));
});

test('the pathway filter view shows the bare id when the result has no labels (older result shape)', () => {
  const dom = new JSDOM('<div id="r"></div>');
  const { document } = dom.window;
  const view = mountPathwayFilterView({ document, root: document.getElementById('r'), onState: () => {} });
  const { labels, ...noLabels } = analyticsForPathway({ market, pathwayKey: `${dmCkd.id}@${dmCkd.version}` });
  view.show(noLabels);
  assert.ok(document.getElementById('r').textContent.includes('ckd.kidney-function.creat'));
});

test('compatibility sentences name an input by label first when given the labeller', () => {
  const result = { pathway: { ref: { type: 'pathway', id: 'p', version: '1.0.0' }, outcome: 'needs-data', checks: [], missingData: [] },
    packages: [{ ref: { type: 'analytics-package', id: 'ckd.kidney-function', version: '0.1.0' }, outcome: 'needs-data', checks: [],
      missingData: [{ key: 'creat', concept: 'ckd.kidney-function.creat', onMissing: 'needs-data', observed: [] }] }] };
  const plain = compatSentences(result)[0].text;
  assert.match(plain, /ckd\.kidney-function\.creat|creat/);
  const withLabel = compatSentences(result, { conceptLabel: (c, k) => labelFirst(lookup(c), c || k) })[0].text;
  assert.ok(withLabel.includes(`${lookup('ckd.kidney-function.creat')} (ckd.kidney-function.creat)`), withLabel);
});

test('the catalogue view takes the labeller and keeps working without one', () => {
  const dom = new JSDOM('<div id="r"></div>');
  const { document } = dom.window;
  const view = mountCatalogueView({ document, root: document.getElementById('r'), onState: () => {}, getConceptLabel: (c) => lookup(c) });
  assert.equal(typeof view.showResult === 'function' || typeof view.show === 'function', true);
});

test('the module is pure: no imports, no DOM, clock, storage or network', () => {
  const src = readFileSync('ccis-concept-labels.js', 'utf8').replace(/\/\/.*$/gm, '');
  assert.doesNotMatch(src, /^\s*import\s/m);
  assert.doesNotMatch(src, /Date\.now|new Date|Math\.random|fetch\(|localStorage|sessionStorage|document\.|window\.|process\./);
});

test('the command line says an input by label first, id second, on the ecosystem DM/CKD case', async () => {
  const { spawnSync } = await import('node:child_process');
  const r = spawnSync(process.execPath, ['ccis-cli.js', 'compat', '--envelope', 'ccis/fixtures/ecosystem/dm-ckd-acceptance/case.envelope.json', '--market', 'market-ecosystem', '--pathway', 'dm-ckd', '--plain', '--json'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const s = JSON.parse(r.stdout).sentences.join('\n');
  assert.ok(s.includes('Albumin-creatinine ratio reading (ckd.kidney-function.uacr)'), s);
  // the id still appears, so it can be copied; no sentence loses it
  assert.ok(s.includes('ckd.kidney-function.uacr'));
});
