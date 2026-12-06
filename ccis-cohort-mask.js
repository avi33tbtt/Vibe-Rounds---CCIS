// CCIS cohort small-cell masking, row 5.6a. Prototype. Synthetic data only. Not for clinical use.
//
//   maskCounts({ manifest, threshold = 5 }) -> { ok: true, masking: { threshold, applied: true }, definition, counts, byReason } | { ok: false, code }
//
// Pure, imports nothing. The manifest is the counts-only result of `cohortManifest` (row 5.5b). A cell with 0 < n < threshold becomes
// { masked: true }, with no number and no range; zero stays 0. When exactly one cell of a group is masked and the group total is shown,
// the next smallest cell is masked too, so the hidden value cannot be found by subtraction. A total below the threshold is masked.
// The default threshold 5 is a placeholder until the clinical owner confirms it (D-393). This is a prototype rule, not a privacy
// guarantee. No rates are produced. Same input gives byte-identical output.
export const CM_REFUSALS = Object.freeze({
  'CM-001': 'The masking threshold must be a whole number of at least 2.',
  'CM-002': 'The manifest could not be read.',
});
export const DEFAULT_THRESHOLD = 5;

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const count = (x) => Number.isInteger(x) && x >= 0;
const ID = { test: (x) => typeof x === 'string' && /^[A-Za-z0-9._-]{1,64}$/.test(x) };
const VERSION = { test: (x) => typeof x === 'string' && /^[A-Za-z0-9.+-]{1,64}$/.test(x) };
const CELLS = ['eligible', 'notEligible', 'indeterminate'];
const STATES = new Set(['false', 'indeterminate', 'true']);
const MASKED = Object.freeze({ masked: true });

function manifestOk(m) {
  return isObj(m) && isObj(m.definition) && ID.test(m.definition.id) && VERSION.test(m.definition.version)
    && isObj(m.counts) && [...CELLS, 'total'].every((k) => count(m.counts[k]))
    && Array.isArray(m.byReason) && m.byReason.every((x) => isObj(x) && ID.test(x.criterion) && STATES.has(x.state) && count(x.count));
}

// Which cells of one group are masked. `total` is the group total as it would be shown.
function maskedFlags(cells, total, threshold) {
  const flags = cells.map((n) => n > 0 && n < threshold);
  const totalShown = !(total > 0 && total < threshold);
  if (totalShown && flags.filter(Boolean).length === 1) {
    let pick = -1;
    cells.forEach((n, i) => { if (!flags[i] && (pick < 0 || n < cells[pick])) pick = i; });
    if (pick >= 0) flags[pick] = true;
  }
  return flags;
}

export function maskCounts(input) {
  const r = isObj(input) ? input : {};
  const threshold = r.threshold === undefined ? DEFAULT_THRESHOLD : r.threshold;
  if (!Number.isInteger(threshold) || threshold < 2) return { ok: false, code: 'CM-001' };
  const m = r.manifest;
  if (!manifestOk(m)) return { ok: false, code: 'CM-002' };
  const total = m.counts.total;
  const f = maskedFlags(CELLS.map((k) => m.counts[k]), total, threshold);
  const counts = { total: total > 0 && total < threshold ? MASKED : total };
  CELLS.forEach((k, i) => { counts[k] = f[i] ? MASKED : m.counts[k]; });
  const groups = new Map();
  m.byReason.forEach((x, i) => { if (!groups.has(x.criterion)) groups.set(x.criterion, []); groups.get(x.criterion).push(i); });
  const byReason = m.byReason.map((x) => ({ criterion: x.criterion, state: x.state, count: x.count }));
  for (const idx of groups.values()) {
    const flags = maskedFlags(idx.map((i) => m.byReason[i].count), total, threshold);
    idx.forEach((i, j) => { if (flags[j]) byReason[i].count = MASKED; });
  }
  return { ok: true, masking: { threshold, applied: true }, definition: { id: m.definition.id, version: m.definition.version }, counts, byReason };
}

// Row 5.6b: the same rule for one tally of states, for example { within: 40, beyond: 3, indeterminate: 7 }. The group total is their sum.
export function maskTally(counts, threshold = DEFAULT_THRESHOLD) {
  if (!Number.isInteger(threshold) || threshold < 2) return { ok: false, code: 'CM-001' };
  const keys = isObj(counts) ? Object.keys(counts).sort() : [];
  if (keys.length < 1 || keys.length > 8 || !keys.every((k) => /^[a-z][a-z-]{0,31}$/.test(k) && count(counts[k]))) return { ok: false, code: 'CM-002' };
  const cells = keys.map((k) => counts[k]);
  const total = cells.reduce((a, b) => a + b, 0);
  const flags = maskedFlags(cells, total, threshold);
  const out = {};
  keys.forEach((k, i) => { out[k] = flags[i] ? MASKED : counts[k]; });
  out.total = total > 0 && total < threshold ? MASKED : total;
  return { ok: true, counts: out };
}
