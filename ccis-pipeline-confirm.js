// CCIS research-to-package pipeline 3, row 5.4c: human confirmation per mapping. Prototype. Synthetic data only. Not for clinical use.
//
//   confirmMappings({ rows, decisions: [{ member, claim, decision, reviewer, date }], validationRecord, version })
//     -> { label: 'draft', rows, canClaimValidated, reasons: [{ code }], refusals: [{ code }] }
//
// Pure, imports nothing. Reviewer and date are inputs; nothing reads a clock. Sets no status: it only says whether a claim of
// `validated` would be allowed (every row confirmed by a named person, and a human validation record with scope and the same version).
// Reasons and refusals are codes only; a reviewer name appears only on the confirmed row it belongs to.
export const PC_REFUSALS = Object.freeze({
  'PC-001': 'A decision names a mapping row that does not exist.',
  'PC-002': 'A second decision was given for the same row; the first stands.',
  'PC-003': 'A decision needs confirm or reject, a named reviewer of at most 100 characters and a date as YYYY-MM-DD.',
  'PC-004': 'At least one mapping row is not confirmed.',
  'PC-005': 'There are no mapping rows.',
  'PC-006': 'The human validation record or its scope is missing.',
  'PC-007': 'The validation record names a different version.',
  'PC-008': 'The request could not be read.',
});

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const text = (x, max = 200) => typeof x === 'string' && x.trim() !== '' && x.length <= max;
const SCOPE = ['population', 'setting', 'intendedUse', 'reviewer'];
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const codes = (set) => [...set].sort(cmp).map((code) => ({ code }));

export function confirmMappings(input) {
  const r = isObj(input) ? input : {};
  if (!Array.isArray(r.rows) || !Array.isArray(r.decisions)) {
    return { label: 'draft', rows: [], canClaimValidated: false, reasons: [], refusals: [{ code: 'PC-008' }] };
  }
  const rows = r.rows.filter((x) => isObj(x) && typeof x.member === 'string' && typeof x.claim === 'string')
    .map((x) => ({ ...x, confirmed: false, status: 'pending' }));
  const byKey = new Map(rows.map((x) => [JSON.stringify([x.member, x.claim]), x]));
  const decided = new Set();
  const refusals = new Set();
  for (const d of r.decisions) {
    const dd = isObj(d) ? d : {};
    const row = byKey.get(JSON.stringify([dd.member, dd.claim]));
    if (!row) { refusals.add('PC-001'); continue; }
    const key = JSON.stringify([dd.member, dd.claim]);
    if (decided.has(key)) { refusals.add('PC-002'); continue; }
    if (!['confirm', 'reject'].includes(dd.decision) || !text(dd.reviewer, 100) || typeof dd.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dd.date)) { refusals.add('PC-003'); continue; }
    decided.add(key);
    if (dd.decision === 'confirm') Object.assign(row, { confirmed: true, status: 'confirmed', reviewer: dd.reviewer, date: dd.date });
    else row.status = 'rejected';
  }
  const reasons = new Set();
  if (rows.length === 0) reasons.add('PC-005');
  else if (rows.some((x) => !x.confirmed)) reasons.add('PC-004');
  const rec = r.validationRecord;
  if (!isObj(rec) || !SCOPE.every((k) => text(rec[k])) || !text(rec.version) || !text(r.version)) reasons.add('PC-006');
  else if (rec.version !== r.version) reasons.add('PC-007');
  rows.sort((a, b) => cmp(a.member, b.member) || cmp(a.claim, b.claim));
  return { label: 'draft', rows, canClaimValidated: reasons.size === 0, reasons: codes(reasons), refusals: codes(refusals) };
}
