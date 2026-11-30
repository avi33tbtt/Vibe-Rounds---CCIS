// MARKET BUILD (row 3.6): the only file here that touches the disk. Prototype. Synthetic data only. Not for clinical use.
//
//   node scripts/market-build.js           publishes the snake element, both analytics versions and the pathway into market/
//   node scripts/market-build.js --set diabetes-ckd   the same for market-diabetes-ckd/ (row 4.5g)
//   node scripts/market-build.js --check   rebuilds in memory and fails if market/ differs (writes nothing)
//
// No network. The core is `ccis-market.js`; this script reads the examples, calls it, and writes the result.

import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync, rmSync } from 'node:fs';
import { dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { canonicalize } from '../ccis-compile.js';
import { emptyMarket, publishArtefact, indexText } from '../ccis-market.js';

const EX = new URL('../ccis/examples/snake/', import.meta.url);
const FIX = new URL('../ccis/fixtures/snake/index.json', import.meta.url);
export const MARKET_DIR = new URL('../market/', import.meta.url);

// Dependency order: the element first, then the analytics, then the pathway that names them.
export const ORDER = [
  'snake-envenomation.element.json',
  'snake-interval.analytics.json',
  'snake-completeness.analytics.json',
  'snake-interval.analytics.0.1.1.json',
  'snake-completeness.analytics.0.1.1.json',
  'snake-documentation.pathway.json',
];

// Row 4.5g: a second, separate folder for the diabetes and CKD demo. The group file is not publishable (M-002).
export const DC_ORDER = [
  'diabetes.element.json',
  'ckd.element.json',
  'diabetes-ckd.sample-gap.analytics.json',
  'diabetes-ckd.sample-gap.analytics.0.1.1.json',
  'diabetes-ckd.sample-gap.analytics.0.1.2.json',
  'diabetes-ckd.sample-gap.analytics.0.1.3.json',
  'diabetes-ckd.documentation.pathway.json', // row 4.5g.0: the page runs through a pathway
];
// Row ECO-C15: the ecosystem content (ED-73): a separate folder, no fixtures. The terminology package is left out (see C15a).
export const ECO_ORDER = [
  'core.presentation', 'core.examination', 'core.assessment-plan', 'core.vitals', 'core.fluid-balance', 'core.event-times',
  'dm.core', 'dm.glycaemic-monitoring', 'ckd.core', 'ckd.kidney-function', 'htn.core',
].map((id) => `${id}.element.json`).concat(['core.vitals-documentation-completeness', 'dm.glycaemic-documentation-completeness', 'dm.glycaemic-monitoring-gap', 'ckd.kidney-function-completeness', 'ckd.kidney-function-monitoring-gap', 'dm-ckd.paired-renal-glycaemic-documentation'].map((id) => `${id}.analytics.json`).concat(['basic-emr.pathway.json', 'dm.pathway.json', 'ckd.pathway.json', 'dm-ckd.group.json', 'dm-ckd.pathway.json']));
export const SETS = {
  snake: { order: ORDER, ex: EX, fix: FIX, dir: MARKET_DIR },
  ecosystem: { order: ECO_ORDER, ex: new URL('../ccis/examples/ecosystem/', import.meta.url), fix: null, dir: new URL('../market-ecosystem/', import.meta.url) },
  'diabetes-ckd': {
    order: DC_ORDER,
    ex: new URL('../ccis/examples/diabetes-ckd/', import.meta.url),
    fix: new URL('../ccis/fixtures/diabetes-ckd/index.json', import.meta.url),
    dir: new URL('../market-diabetes-ckd/', import.meta.url),
  },
};

export function buildMarket(set = 'snake') {
  const { order, ex, fix } = SETS[set];
  const fixtures = fix === null ? [] : JSON.parse(readFileSync(fix, 'utf8')).cases.map((c) => c.case);
  let market = emptyMarket();
  for (const name of order) {
    const text = readFileSync(new URL(name, ex), 'utf8');
    const c = canonicalize(text);
    if (!c.ok) throw new Error(`${name}: ${c.code}`);
    const r = publishArtefact({ market, artefact: JSON.parse(text), fixtures });
    if (!r.ok) throw new Error(`${name}: ${r.refusal.id} ${JSON.stringify(r.refusal.detail ?? {})}`);
    market = r.market;
  }
  return market;
}

export const marketFiles = (market) => ({ 'index.json': indexText(market), ...market.files });

function walk(dir, base = '') {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const rel = base === '' ? e.name : `${base}/${e.name}`;
    if (e.isDirectory()) out.push(...walk(new URL(`${e.name}/`, dir), rel));
    else if (e.name !== '.gitattributes') out.push(rel);
  }
  return out;
}

const label = (set) => (set === 'snake' ? 'market/' : `market-${set}/`);

export function main(argv = process.argv.slice(2)) {
  const at = argv.indexOf('--set');
  const set = at === -1 ? 'snake' : argv[at + 1];
  if (!Object.hasOwn(SETS, set)) { console.error('Unknown market set. Use snake, diabetes-ckd or ecosystem.'); return 1; }
  const MARKET_DIR = SETS[set].dir;
  const want = marketFiles(buildMarket(set));
  if (argv.includes('--check')) {
    const have = existsSync(MARKET_DIR) ? walk(MARKET_DIR) : [];
    const problems = [];
    for (const [rel, text] of Object.entries(want)) {
      if (!have.includes(rel)) problems.push(`missing: ${rel}`);
      else if (readFileSync(new URL(rel, MARKET_DIR), 'utf8') !== text) problems.push(`differs: ${rel}`);
    }
    for (const rel of have) if (!(rel in want)) problems.push(`unlisted: ${rel}`);
    if (problems.length > 0) { console.error(problems.join('\n')); return 1; }
    console.log(`${label(set)} matches a fresh build (${Object.keys(want).length} files).`);
    return 0;
  }
  if (existsSync(MARKET_DIR)) for (const rel of walk(MARKET_DIR)) rmSync(new URL(rel, MARKET_DIR));
  for (const [rel, text] of Object.entries(want)) {
    const target = new URL(rel, MARKET_DIR);
    mkdirSync(dirname(target.pathname), { recursive: true });
    writeFileSync(target, text);
  }
  console.log(`${label(set)} written (${Object.keys(want).length} files).`);
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) process.exitCode = main();
