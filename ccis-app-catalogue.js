// BROWSER APP, row 3.8d: pure compatibility catalogue model. Prototype. Synthetic data only. Not for clinical use.
//
// Turns one compatibility result into rows a page can show. No clock, storage or network. Imports only
// bundle-safe modules. Unknown never becomes compatible: an outcome or reason this page does not know is
// shown as unrecognised and grouped apart (D-161). Findings name ids, keys and versions, never patient values.

import { conceptLabels } from './ccis-concept-labels.js';
import { resolveCompatibility, resolveStaticCompat, COMPAT_REASONS, OUTCOMES, PREVIEW_BANNER } from './ccis-compat.js';
import { compareSemver } from './ccis-validator.js';
import { heldFromMarket } from './ccis-app-import-report.js';

// A copy of CLI_RUNTIME (ccis-cli-flow.js is not bundle-safe, D-141); a test keeps the two equal.
export const APP_RUNTIME = Object.freeze({
  standardMajors: Object.freeze([0]),
  engine: Object.freeze({ version: '0.1.0' }),
  operatorSet: Object.freeze({ name: 'ccis-core-ops', majors: Object.freeze([0]) }),
  limits: Object.freeze({ maxSteps: 1000, maxDepth: 24, maxOutputBytes: 65536 }),
  understoodExtensions: Object.freeze([]),
});

const S_NO_MARKET = 'Load a shared library first.';
const S_NO_KEY = 'Choose a pathway first.';
const S_NOT_FOUND = 'The chosen pathway is not in the shared library.';
const S_UNKNOWN_REASON = 'The reason is not recognised by this version of the page.';
const OTHER = 'other';
const OTHER_LABEL = 'Unrecognised outcome';

const isObj = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const MEANING = new Map(COMPAT_REASONS.map((r) => [r.id, r.meaning]));
const text = (v) => (typeof v === 'string' ? v : '');
const strings = (v) => (Array.isArray(v) ? v.filter((s) => typeof s === 'string') : []);

export function compatibilityFor({ market, pathwayKey, context } = {}) {
  const entries = isObj(market) && isObj(market.index) && Array.isArray(market.index.entries) ? market.index.entries : null;
  if (entries === null) return { ok: false, sentence: S_NO_MARKET };
  if (typeof pathwayKey !== 'string' || pathwayKey === '') return { ok: false, sentence: S_NO_KEY };
  const hit = entries.find((e) => e.type === 'pathway' && `${e.id}@${e.version}` === pathwayKey);
  if (!hit || typeof market.files?.[hit.path] !== 'string') return { ok: false, sentence: S_NOT_FOUND };
  const result = resolveCompatibility({
    pathway: JSON.parse(market.files[hit.path]),
    held: heldFromMarket(market),
    context: context === undefined ? null : context,
    runtime: APP_RUNTIME,
    request: { mode: 'preview' },
  });
  return { ok: true, result };
}

function rowOf(entry) {
  const known = Object.hasOwn(OUTCOMES, entry?.outcome);
  const checks = Array.isArray(entry?.checks) ? entry.checks : [];
  const explanations = [];
  for (const c of checks) {
    for (const f of Array.isArray(c?.findings) ? c.findings : []) {
      explanations.push({
        check: text(c.name),
        state: text(f.state),
        reason: text(f.reason),
        meaning: MEANING.has(f.reason) ? MEANING.get(f.reason) : S_UNKNOWN_REASON,
        detail: text(f.detail),
        needs: text(f.needs),
      });
    }
  }
  return {
    kind: text(entry?.ref?.type),
    id: text(entry?.ref?.id),
    version: text(entry?.ref?.version),
    outcome: known ? entry.outcome : OTHER,
    label: known ? OUTCOMES[entry.outcome] : OTHER_LABEL,
    mayRun: entry?.policy?.mayRun === true,
    explanations,
    satisfied: strings(entry?.satisfied),
    needed: strings(entry?.needed),
  };
}

export function catalogueModel(result) {
  const entries = isObj(result) ? [result.pathway, ...(Array.isArray(result.packages) ? result.packages : [])].filter(isObj) : [];
  const rows = entries.map(rowOf);
  const groups = {};
  for (const k of [...Object.keys(OUTCOMES), OTHER]) groups[k] = [];
  rows.forEach((r, i) => groups[r.outcome].push(i));
  const counts = {};
  for (const k of Object.keys(groups)) counts[k] = groups[k].length;
  const policy = isObj(result) && isObj(result.pathway) && isObj(result.pathway.policy) ? result.pathway.policy : {};
  const banners = [...new Set([PREVIEW_BANNER, ...(Array.isArray(policy.banners) ? policy.banners.map((b) => text(b?.text)).filter(Boolean) : [])])];
  return { rows, groups, counts, banners };
}

// ---------------------------------------------------------------------------------------------
// Ecosystem row E2 (ED-131, ED-132): which analytics packages line up with a pathway, before any data exists.
// Input concepts come from each analytics file (as the binder reads them); the pathway's concepts come from the
// index entries of its member elements. A result says what lines up, never that anything may run.
// ---------------------------------------------------------------------------------------------
const BLOCKED = ['rejected', 'withdrawn']; // a test keeps this equal to ccis-app-import-report.js
const kebab = (k) => k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());
const GROUPS = ['contextual-element', 'element-group'];
const sameRef = (e, r) => e.id === r.id && (typeof r.version === 'string' ? e.version === r.version : true);

export function analyticsForPathway({ market, pathwayKey } = {}) {
  const entries = isObj(market) && isObj(market.index) && Array.isArray(market.index.entries) ? market.index.entries.filter(isObj) : null;
  if (entries === null) return { ok: false, sentence: S_NO_MARKET };
  if (typeof pathwayKey !== 'string' || pathwayKey === '') return { ok: false, sentence: S_NO_KEY };
  const hit = entries.find((e) => e.type === 'pathway' && `${e.id}@${e.version}` === pathwayKey);
  if (!hit || typeof market.files?.[hit.path] !== 'string') return { ok: false, sentence: S_NOT_FOUND };
  const pathway = JSON.parse(market.files[hit.path]);

  const concepts = new Set();
  const addFrom = (e) => { for (const c of [...strings(e.provides), ...strings(e.requires)]) concepts.add(c); };
  for (const r of Array.isArray(hit.references) ? hit.references : []) {
    if (!isObj(r) || !GROUPS.includes(r.type)) continue;
    for (const e of entries.filter((x) => x.type === r.type && sameRef(x, r))) {
      addFrom(e);
      if (e.type === 'element-group') for (const g of Array.isArray(e.references) ? e.references : []) if (isObj(g)) for (const m of entries.filter((x) => GROUPS.includes(x.type) && sameRef(x, g))) addFrom(m);
    }
  }

  const best = new Map();
  for (const e of entries) {
    if (e.type !== 'analytics-package' || BLOCKED.includes(e.status)) continue;
    const c = best.get(e.id);
    if (!c || (compareSemver(e.version, c.version) ?? 0) > 0) best.set(e.id, e);
  }
  const listed = new Map((Array.isArray(pathway.analytics) ? pathway.analytics : []).filter((a) => isObj(a) && isObj(a.ref)).map((a) => [a.ref.id, a.requirement]));
  const held = heldFromMarket(market);

  const rows = [...best.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)).map((e) => {
    const doc = JSON.parse(market.files[e.path]);
    const inputs = [...new Set((Array.isArray(doc.inputs) ? doc.inputs : []).filter((i) => isObj(i) && typeof i.element === 'string' && typeof i.field === 'string').map((i) => `${i.element}.${kebab(i.field)}`))].sort();
    const missing = inputs.filter((c) => !concepts.has(c));
    const filter = inputs.length === 0 || missing.length === inputs.length ? 'no-overlap' : missing.length === 0 ? 'fits' : 'partial';
    const asked = listed.has(e.id) ? pathway : { ...pathway, analytics: [...(Array.isArray(pathway.analytics) ? pathway.analytics : []), { ref: { id: e.id, type: 'analytics-package', version: e.version }, requirement: 'optional' }] };
    const res = resolveStaticCompat({ pathway: asked, held, runtime: APP_RUNTIME, request: { mode: 'preview' } });
    const mine = res.packages.find((p) => p.ref?.id === e.id);
    const reasons = (mine ? mine.checks : []).flatMap((c) => c.findings.map((f) => ({ reason: text(f.reason), meaning: MEANING.has(f.reason) ? MEANING.get(f.reason) : S_UNKNOWN_REASON })));
    return { id: e.id, version: e.version, listed: listed.get(e.id) ?? null, inputs, missing, filter, staticOutcome: mine && Object.hasOwn(OUTCOMES, mine.outcome) ? mine.outcome : OTHER, reasons };
  });
  // Row U1.7a: a label for every concept shown, label first in the view. Ids are unchanged.
  const lookup = conceptLabels(market);
  const labels = {};
  for (const c of [...concepts, ...rows.flatMap((r) => [...r.inputs, ...r.missing])]) { const l = lookup(c); if (l !== undefined) labels[c] = l; }
  return { ok: true, pathway: { id: hit.id, version: hit.version }, concepts: [...concepts].sort(), rows, labels };
}
