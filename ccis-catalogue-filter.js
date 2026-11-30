// CATALOGUE DISCOVERY, row 5.2d: filters that read a market index entry alone. Prototype. Synthetic data only. Not for clinical use.
//
// Pure: no clock, file, network or DOM. Same input, same bytes out; the input is never changed.
// Lists only: no ranking, no advice, nothing hidden. An entry with no value for a filtered facet is left out and
// counted (unmatchedFacet), never treated as a match. An unknown filter key is refused, not ignored.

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
