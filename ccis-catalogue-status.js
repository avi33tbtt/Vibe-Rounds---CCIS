// CATALOGUE STATUS, row 5.2e1: what an artefact CLAIMS about its status, and whether a validated claim is credited.
// Prototype. Synthetic data only. Not for clinical use. Pure: no clock, file, network or DOM.
// A label never says safe, suitable or approved. Text is shown exactly as stored; nothing is inferred.

export const STATUS_LABELS = Object.freeze({
  draft: 'Draft', submitted: 'Submitted', 'in-review': 'In review', reviewed: 'Reviewed',
  validated: 'Validated', 'conditionally-validated': 'Conditionally validated',
  deprecated: 'Deprecated', withdrawn: 'Withdrawn', rejected: 'Rejected',
});

const isObj = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const refuse = (code, sentence) => ({ ok: false, code, sentence });
const FIELDS = ['version', 'population', 'setting', 'intendedUse'];
const CLAIMS = ['validated', 'conditionally-validated'];

export function statusRecord({ market, entry } = {}) {
  if (!isObj(market) || !isObj(market.index) || !isObj(market.files)) return refuse('CAT-S-001', 'The market has no index or files.');
  if (!isObj(entry) || ['id', 'version', 'status', 'path'].some((k) => typeof entry[k] !== 'string')) return refuse('CAT-S-002', 'The entry is not readable.');
  const status = entry.status;
  const label = Object.hasOwn(STATUS_LABELS, status) ? STATUS_LABELS[status] : null;
  let v = null;
  let readable = true;
  try { v = JSON.parse(market.files[entry.path])?.manifest?.validation; } catch { readable = false; }
  const missing = isObj(v) ? FIELDS.filter((k) => typeof v[k] !== 'string') : FIELDS;
  const record = isObj(v) && missing.length === 0 ? Object.fromEntries(FIELDS.map((k) => [k, v[k]])) : null;
  let credited = null;
  let reason = null;
  if (label === null) reason = 'The status is not one this catalogue knows.';
  else if (CLAIMS.includes(status)) {
    credited = false;
    if (!readable) reason = 'The artefact file could not be read.';
    else if (!isObj(v)) reason = 'The artefact has no validation record.';
    else if (missing.length > 0) reason = `The validation record is missing: ${missing.join(', ')}.`;
    else if (v.version !== entry.version) reason = `The validation record names version ${v.version}, not ${entry.version}.`;
    else credited = true;
  }
  return { ok: true, status, label, credited, record, reason };
}
