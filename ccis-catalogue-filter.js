// CATALOGUE DISCOVERY, row 5.2d: filters that read a market index entry alone. Prototype. Synthetic data only. Not for clinical use.
//
// Pure: no clock, file, network or DOM. Same input, same bytes out; the input is never changed.
// Lists only: no ranking, no advice, nothing hidden. An entry with no value for a filtered facet is left out and
// counted (unmatchedFacet), never treated as a match. An unknown filter key is refused, not ignored.

import { resolveStaticCompat, OUTCOMES } from './ccis-compat.js';
import { statusRecord } from './ccis-catalogue-status.js';

export const FILTER_VERSION = '0.1.0';
export const TYPES = Object.freeze(['pathway', 'contextual-element', 'element-group', 'analytics-package']);
export const STATUSES = Object.freeze(['draft', 'reviewed', 'validated', 'deprecated']);
const KEYS = ['type', 'status', 'concept', 'requiredData', 'inPathway'];

const isObj = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const strings = (v) => v.filter((s) => typeof s === 'string');
const refuse = (code, sentence) => ({ ok: false, code, sentence });

export function filterCatalogue({ index, filters = {} } = {}) {
  if (!isObj(filters)) return refuse('CAT-F-001', 'The filters must be an object.');
  for (const k of Object.keys(filters)) if (!KEYS.includes(k)) return refuse('CAT-F-002', `Unknown filter: ${k}.`);
  for (const k of Object.keys(filters)) {
    const v = filters[k];
    const bad = typeof v !== 'string' || v === '' || (k === 'type' && !TYPES.includes(v)) || (k === 'status' && !STATUSES.includes(v));
    if (bad) return refuse('CAT-F-003', `The value of filter ${k} is not allowed.`);
  }
  if (!isObj(index) || !Array.isArray(index.entries)) return refuse('CAT-F-004', 'The index has no entries list.');
  const entries = index.entries.filter(isObj);

  let members = null;
  let sentence;
  if (Object.hasOwn(filters, 'inPathway')) {
    const hit = entries.find((e) => e.type === 'pathway' && `${e.id}@${e.version}` === filters.inPathway);
    if (!hit) return { ok: true, entries: [], unmatchedFacet: 0, sentence: `The pathway ${filters.inPathway} is not in the index.` };
    members = new Set((Array.isArray(hit.references) ? hit.references : []).filter(isObj).map((r) => `${r.type}|${r.id}|${r.version}`));
  }

  const check = {
    type: (e) => (typeof e.type === 'string' ? e.type === filters.type : null),
    status: (e) => (typeof e.status === 'string' ? e.status === filters.status : null),
    concept: (e) => (Array.isArray(e.provides) || Array.isArray(e.requires)
      ? [...(Array.isArray(e.provides) ? strings(e.provides) : []), ...(Array.isArray(e.requires) ? strings(e.requires) : [])].includes(filters.concept)
      : null),
    requiredData: (e) => (Array.isArray(e.requires) ? strings(e.requires).includes(filters.requiredData) : null),
    inPathway: (e) => members.has(`${e.type}|${e.id}|${e.version}`),
  };

  const out = [];
  let unmatchedFacet = 0;
  for (const e of entries) {
    let keep = true;
    for (const k of KEYS) {
      if (!Object.hasOwn(filters, k)) continue;
      const r = check[k](e);
      if (r === null) { unmatchedFacet += 1; keep = false; break; }
      if (!r) { keep = false; break; }
    }
    if (keep) out.push(e);
  }
  return { ok: true, entries: out, unmatchedFacet };
}

// Row 5.2d1: stated validation scope. Reads manifest.validation (population, setting) from the artefact text already in market.files.
// Exact text only. Reports what an artefact states, never suitability. Unreadable facet: left out and counted.
export function filterByValidatedScope({ market, entries, filters = {} } = {}) {
  if (!isObj(filters) || Object.keys(filters).some((k) => k !== 'population' && k !== 'setting')
    || Object.values(filters).some((v) => typeof v !== 'string' || v === '')) return refuse('CAT-F-005', 'The scope filters are not allowed.');
  if (!isObj(market) || !isObj(market.index) || !Array.isArray(market.index.entries) || !isObj(market.files)) return refuse('CAT-F-006', 'The market has no index or files.');
  if (entries !== undefined && !Array.isArray(entries)) return refuse('CAT-F-007', 'The entries must be a list.');
  const list = (entries ?? market.index.entries).filter(isObj);
  const keys = Object.keys(filters);
  if (keys.length === 0) return { ok: true, entries: list, unmatchedFacet: 0 };
  const out = [];
  let unmatchedFacet = 0;
  for (const e of list) {
    let v = null;
    try { v = JSON.parse(market.files[e.path])?.manifest?.validation; } catch { v = null; }
    if (!isObj(v) || keys.some((k) => typeof v[k] !== 'string')) { unmatchedFacet += 1; continue; }
    if (keys.every((k) => v[k] === filters[k])) out.push(e);
  }
  return { ok: true, entries: out, unmatchedFacet };
}

// Row 5.2d2: keep pathways whose static compatibility outcome is one asked for. A static outcome is never permission to run.
export function filterByStaticCompat({ market, entries, runtime, request, outcomes } = {}) {
  const ok = Object.keys(OUTCOMES).filter((k) => k !== 'needs-data');
  if (!Array.isArray(outcomes) || outcomes.length === 0 || outcomes.some((o) => !ok.includes(o))) return refuse('CAT-F-008', 'The outcomes asked for are not allowed.');
  if (!isObj(runtime)) return refuse('CAT-F-009', 'A runtime description is needed.');
  if (!isObj(market) || !isObj(market.index) || !Array.isArray(market.index.entries) || !isObj(market.files) || (entries !== undefined && !Array.isArray(entries))) return refuse('CAT-F-010', 'The market or the entries are not readable.');
  const parse = (t) => { try { const d = JSON.parse(t); return isObj(d) && isObj(d.manifest) ? d : null; } catch { return null; } };
  const held = Object.values(market.files).map(parse).filter(Boolean);
  const out = [];
  const outcomeById = {};
  let notAssessed = 0;
  for (const e of (entries ?? market.index.entries).filter(isObj)) {
    const doc = e.type === 'pathway' ? parse(market.files[e.path]) : null;
    if (!doc) { notAssessed += 1; continue; }
    const o = resolveStaticCompat({ pathway: doc, held, runtime, request }).pathway.outcome;
    if (outcomes.includes(o)) { out.push(e); outcomeById[e.id] = o; }
  }
  return { ok: true, entries: out, outcomeById, notAssessed };
}

// Row 5.2d3a: evidence filter. Lists what an artefact CLAIMS (status) and whether a validated claim is credited. Never says safe.
// credited:true keeps credited claims; credited:false keeps failed claims; entries making no claim are counted, not matched.
export function filterByEvidence({ market, entries, filters = {} } = {}) {
  if (!isObj(filters) || Object.keys(filters).some((k) => k !== 'status' && k !== 'credited')
    || (Object.hasOwn(filters, 'status') && (typeof filters.status !== 'string' || filters.status === ''))
    || (Object.hasOwn(filters, 'credited') && typeof filters.credited !== 'boolean')) return refuse('CAT-F-011', 'The evidence filters are not allowed.');
  if (!isObj(market) || !isObj(market.index) || !Array.isArray(market.index.entries) || !isObj(market.files) || (entries !== undefined && !Array.isArray(entries))) return refuse('CAT-F-012', 'The market or the entries are not readable.');
  const list = (entries ?? market.index.entries).filter(isObj);
  const out = [];
  let unmatchedFacet = 0;
  for (const e of list) {
    const r = statusRecord({ market, entry: e });
    if (!r.ok) { unmatchedFacet += 1; continue; }
    if (Object.hasOwn(filters, 'status') && r.status !== filters.status) continue;
    if (Object.hasOwn(filters, 'credited')) {
      if (r.credited === null) { unmatchedFacet += 1; continue; }
      if (r.credited !== filters.credited) continue;
    }
    out.push(e);
  }
  return { ok: true, entries: out, unmatchedFacet };
}
