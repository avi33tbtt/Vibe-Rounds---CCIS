// CCIS cohort definition and three-valued eligibility evaluator, row 5.5a. Prototype. Synthetic data only. Not for clinical use.
//
//   evaluateCohort({ definition, subjects: [{ key, context }] })
//     -> { ok: true, results: [{ subject, state, reasons: [{ criterion, state, refs }] }] } | { ok: false, code }
//
// Pure, imports nothing. A definition holds state tests only (no number, unit, comparison or threshold) and never member ids.
// Per criterion: true when a record is in the tested state; false only when records are in one different KNOWN state;
// indeterminate when there is no record, the state is unknown or not collected, or records disagree. Unknown never becomes false.
// `refs` are record ids only, never values. The subject key is the caller's opaque key, never read from the context.
export const CO_REFUSALS = Object.freeze({
  'CO-001': 'The cohort definition could not be read.',
  'CO-002': 'A subject or its context could not be read.',
});

export const TESTS = Object.freeze(['present', 'absent', 'explicitly-negative', 'not-applicable']);
const RECORD_STATES = new Set(['absent', 'unknown', 'not-collected', 'not-applicable', 'explicitly-negative']);
const UNKNOWN = new Set(['unknown', 'not-collected']);
const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const ID = { test: (x) => typeof x === 'string' && /^[A-Za-z0-9._-]{1,64}$/.test(x) };

function definitionOk(d) {
  if (!isObj(d) || !ID.test(d.id) || typeof d.version !== 'string' || d.version.trim() === '') return false;
  if (d.combine !== 'all' && d.combine !== 'any') return false;
  if (!Array.isArray(d.criteria) || d.criteria.length < 1 || d.criteria.length > 8) return false;
  const ids = new Set();
  for (const c of d.criteria) {
    if (!isObj(c) || !ID.test(c.id) || ids.has(c.id) || typeof c.concept !== 'string' || c.concept === '' || !TESTS.includes(c.test)) return false;
    ids.add(c.id);
  }
  return true;
}

function criterion(c, context) {
  const recs = context.observations.filter((o) => o.status !== 'entered-in-error' && o.state !== 'entered-in-error' && isObj(o.concept)
    && Array.isArray(o.concept.codes) && o.concept.codes.some((k) => isObj(k) && k.system === 'local' && k.code === c.concept));
  const refs = recs.map((o) => o.id).sort(cmp);
  if (recs.length === 0) return { criterion: c.id, state: 'indeterminate', refs };
  const states = new Set(recs.map((o) => (o.state === undefined ? 'present' : o.state)));
  if (states.size > 1) return { criterion: c.id, state: 'indeterminate', refs };
  const [s] = states;
  if (UNKNOWN.has(s)) return { criterion: c.id, state: 'indeterminate', refs };
  return { criterion: c.id, state: s === c.test ? 'true' : 'false', refs };
}

export function evaluateCohort(input) {
  const r = isObj(input) ? input : {};
  if (!definitionOk(r.definition)) return { ok: false, code: 'CO-001' };
  if (!Array.isArray(r.subjects)) return { ok: false, code: 'CO-002' };
  const keys = new Set();
  for (const s of r.subjects) {
    const c = isObj(s) ? s.context : null;
    if (!isObj(s) || typeof s.key !== 'string' || s.key === '' || keys.has(s.key) || !isObj(c) || c.contextForm !== 'ccis-context/1' || !Array.isArray(c.observations)
      || !c.observations.every((o) => isObj(o) && typeof o.id === 'string' && (o.state === undefined || typeof o.state !== 'string' || RECORD_STATES.has(o.state) || o.state === 'entered-in-error'))) return { ok: false, code: 'CO-002' };
    keys.add(s.key);
  }
  const results = r.subjects.map((s) => {
    const reasons = r.definition.criteria.map((c) => criterion(c, s.context));
    const st = reasons.map((x) => x.state);
    const t = (v) => st.includes(v);
    let state;
    if (r.definition.combine === 'all') state = t('false') ? 'not-eligible' : t('indeterminate') ? 'indeterminate' : 'eligible';
    else state = t('true') ? 'eligible' : t('indeterminate') ? 'indeterminate' : 'not-eligible';
    return { subject: s.key, state, reasons };
  }).sort((a, b) => cmp(a.subject, b.subject));
  return { ok: true, results };
}

// Counts only: no subject key, no record id, no value, and no masking (masking is row 5.6a).
export function cohortManifest(definition, evaluated) {
  if (!definitionOk(definition) || !isObj(evaluated) || evaluated.ok !== true || !Array.isArray(evaluated.results)) return { ok: false, code: 'CO-001' };
  const counts = { eligible: 0, notEligible: 0, indeterminate: 0, total: evaluated.results.length };
  const cell = new Map();
  for (const r of evaluated.results) {
    counts[r.state === 'not-eligible' ? 'notEligible' : r.state] += 1;
    for (const x of r.reasons) cell.set(`${x.criterion}|${x.state}`, (cell.get(`${x.criterion}|${x.state}`) || 0) + 1);
  }
  const byReason = [];
  for (const c of definition.criteria) for (const s of ['false', 'indeterminate', 'true']) byReason.push({ criterion: c.id, state: s, count: cell.get(`${c.id}|${s}`) || 0 });
  byReason.sort((a, b) => cmp(a.criterion, b.criterion) || cmp(a.state, b.state));
  return { ok: true, manifest: { definition: { id: definition.id, version: definition.version }, counts, byReason } };
}
