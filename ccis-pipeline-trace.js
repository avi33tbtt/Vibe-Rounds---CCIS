// CCIS research-to-package pipeline 1, row 5.4a: the source trace check. Prototype. Synthetic data only. Not for clinical use.
//
//   traceClaims({ population, setting, intendedUse, sources: [{ id, text }], claims: [{ id, statement, source, start, end }] })
//     -> { label: 'draft', ok, code?, traced: [...], rejected: [{ id, code }] }
//
// Pure, imports nothing. A claim is traced only if it names a passage of the pasted text by character offsets and every
// digit run in its statement also appears in that passage. No text similarity, no semantic judgement. A rejection
// carries a fixed code only: it never echoes the statement, the text or an id that is not a plain string of safe length.
export const P_REFUSALS = Object.freeze({
  'P-001': 'The claim names a source that was not given.',
  'P-002': 'The claim offsets do not select a passage of at most 400 characters inside the source text.',
  'P-003': 'The selected passage is empty or only spaces.',
  'P-004': 'The statement holds a number that its passage does not hold.',
  'P-005': 'Population, setting and intended use are all required, and sources and claims must be lists.',
});

const MAX_PASSAGE = 400;
const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const blank = (x) => typeof x !== 'string' || x.trim() === '';
const safeId = (x) => (typeof x === 'string' && /^[A-Za-z0-9._-]{1,64}$/.test(x) ? x : '(unreadable)');

export function traceClaims(request) {
  const r = isObj(request) ? request : {};
  const whole = blank(r.population) || blank(r.setting) || blank(r.intendedUse) || !Array.isArray(r.sources) || !Array.isArray(r.claims);
  if (whole) return { label: 'draft', ok: false, code: 'P-005', traced: [], rejected: [] };
  const texts = new Map();
  for (const s of r.sources) if (isObj(s) && typeof s.id === 'string' && typeof s.text === 'string' && !texts.has(s.id)) texts.set(s.id, s.text);
  const traced = [];
  const rejected = [];
  for (const c of r.claims) {
    const cl = isObj(c) ? c : {};
    const reject = (code) => rejected.push({ id: safeId(cl.id), code });
    if (typeof cl.source !== 'string' || !texts.has(cl.source)) { reject('P-001'); continue; }
    const text = texts.get(cl.source);
    const { start, end } = cl;
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || start >= end || end > text.length || end - start > MAX_PASSAGE) { reject('P-002'); continue; }
    const passage = text.slice(start, end);
    if (passage.trim() === '') { reject('P-003'); continue; }
    const statement = typeof cl.statement === 'string' ? cl.statement : '';
    if ((statement.match(/\d+/g) || []).some((n) => !passage.includes(n))) { reject('P-004'); continue; }
    traced.push({ id: safeId(cl.id), statement, source: cl.source, start, end, passage, confirmed: false });
  }
  return { label: 'draft', ok: true, traced, rejected };
}
