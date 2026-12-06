// CCIS research-to-package pipeline 2, row 5.4b: map traced claims to members of an accepted draft. Prototype. Synthetic data only. Not for clinical use.
//
//   mapClaims({ artefact, assumptions, traced, mappings: [{ member, claim }] })
//     -> { label: 'draft', ok, rows: [{ member, claim, passage, confirmed: false }], unmapped: [member], refusals: [{ code, member }] }
//
// Pure, imports nothing. Builds nothing and confirms nothing (confirmation is row 5.4c). A number-typed value in a member that is in no
// mapped passage is refused. A refusal carries a code and a safe member name only, never a value or a passage.
export const PM_REFUSALS = Object.freeze({
  'PM-001': 'The mapping names a claim that was not traced.',
  'PM-002': 'The mapping names a member that the draft does not have, or the manifest.',
  'PM-003': 'A member has neither a mapped claim nor a stated assumption.',
  'PM-004': 'The same member and claim are mapped twice.',
  'PM-005': 'A member holds a number that no mapped passage holds.',
  'PM-006': 'The request could not be read.',
});

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const safe = (x) => (typeof x === 'string' && /^[A-Za-z][A-Za-z0-9-]{0,63}$/.test(x) ? x : '(unreadable)');
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const numbers = (v, out = []) => {
  if (typeof v === 'number') out.push(String(v));
  else if (Array.isArray(v)) v.forEach((x) => numbers(x, out));
  else if (isObj(v)) Object.values(v).forEach((x) => numbers(x, out));
  return out;
};

export function mapClaims(input) {
  const r = isObj(input) ? input : {};
  if (!isObj(r.artefact) || !Array.isArray(r.assumptions) || !Array.isArray(r.traced) || !Array.isArray(r.mappings)) {
    return { label: 'draft', ok: false, rows: [], unmapped: [], refusals: [{ code: 'PM-006', member: '(unreadable)' }] };
  }
  const traced = new Map();
  for (const t of r.traced) if (isObj(t) && typeof t.id === 'string' && typeof t.passage === 'string' && !traced.has(t.id)) traced.set(t.id, t.passage);
  const members = Object.keys(r.artefact).filter((k) => k !== 'manifest');
  const memberSet = new Set(members);
  const assumed = new Set(r.assumptions.filter(isObj).map((a) => a.member));
  const rows = [];
  const refusals = [];
  const seen = new Set();
  for (const m of r.mappings) {
    const mp = isObj(m) ? m : {};
    const name = safe(mp.member);
    if (typeof mp.member !== 'string' || !memberSet.has(mp.member)) { refusals.push({ code: 'PM-002', member: name }); continue; }
    if (typeof mp.claim !== 'string' || !traced.has(mp.claim)) { refusals.push({ code: 'PM-001', member: name }); continue; }
    const key = JSON.stringify([mp.member, mp.claim]);
    if (seen.has(key)) { refusals.push({ code: 'PM-004', member: name }); continue; }
    seen.add(key);
    rows.push({ member: mp.member, claim: mp.claim, passage: traced.get(mp.claim), confirmed: false });
  }
  const unmapped = [];
  for (const k of members) {
    const mine = rows.filter((x) => x.member === k);
    if (mine.length === 0) { unmapped.push(k); if (!assumed.has(k)) refusals.push({ code: 'PM-003', member: safe(k) }); }
    if (numbers(r.artefact[k]).some((n) => !mine.some((x) => x.passage.includes(n)))) refusals.push({ code: 'PM-005', member: safe(k) });
  }
  rows.sort((a, b) => cmp(a.member, b.member) || cmp(a.claim, b.claim));
  refusals.sort((a, b) => cmp(a.code, b.code) || cmp(a.member, b.member));
  return { label: 'draft', ok: refusals.length === 0, rows, unmapped: unmapped.sort(cmp), refusals };
}
