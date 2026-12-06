// CCIS cohort analytics record with provenance, row 5.6b. Prototype. Synthetic data only. Not for clinical use.
//
//   cohortRecord({ definition, masked, analytics: [{ id, version, checksum, counts }], evaluationTime })
//     -> { ok: true, record, text } | { ok: false, code }
//
// Pure. `masked` is an ok result of `maskCounts` (row 5.6a). `counts` of an analytic are tallies per output state that the existing
// runner already produced for each subject; this row only tallies, never re-evaluates, and every tally goes through `maskTally`.
// The record holds ids, versions, checksums, masked counts and the labels `synthetic` and `descriptive`: no subject key, no record id,
// no value. `evaluationTime` is an input, echoed as given, never read from a clock. The checksum uses the same canonical bytes and
// `checksumOf` as the compiler (ccis-compile.js), not a new hash. Same inputs give the same bytes.
import { canonicalize, checksumOf } from './ccis-compile.js';
import { maskTally } from './ccis-cohort-mask.js';

export const CP_REFUSALS = Object.freeze({
  'CP-001': 'An analytic is missing an id, a version, a checksum or its tallies, or is listed twice.',
  'CP-002': 'The masked counts could not be read.',
  'CP-003': 'The evaluation time must be given as text of at most 40 characters.',
  'CP-004': 'The cohort definition could not be read.',
});
export const RECORD_FORM = 'ccis-cohort-record/1';

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const ID = { test: (x) => typeof x === 'string' && /^[A-Za-z0-9._-]{1,64}$/.test(x) };
const VERSION = { test: (x) => typeof x === 'string' && /^[A-Za-z0-9.+-]{1,64}$/.test(x) };
const SUM = /^sha256:[0-9a-f]{64}$/;
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const refuse = (code) => ({ ok: false, code });

export function cohortRecord(input) {
  const r = isObj(input) ? input : {};
  const d = r.definition;
  const dc = isObj(d) ? canonicalize(d) : { ok: false };
  if (!dc.ok || !ID.test(d.id) || !VERSION.test(d.version)) return refuse('CP-004');
  const m = r.masked;
  if (!isObj(m) || m.ok !== true || !isObj(m.masking) || m.masking.applied !== true || !isObj(m.counts) || !Array.isArray(m.byReason)) return refuse('CP-002');
  if (typeof r.evaluationTime !== 'string' || r.evaluationTime.trim() === '' || r.evaluationTime.length > 40) return refuse('CP-003');
  if (!Array.isArray(r.analytics)) return refuse('CP-001');
  const seen = new Set();
  const analytics = [];
  for (const a of r.analytics) {
    if (!isObj(a) || !ID.test(a.id) || !VERSION.test(a.version) || typeof a.checksum !== 'string' || !SUM.test(a.checksum) || seen.has(`${a.id}|${a.version}`)) return refuse('CP-001');
    seen.add(`${a.id}|${a.version}`);
    const t = maskTally(a.counts, m.masking.threshold);
    if (!t.ok) return refuse('CP-001');
    analytics.push({ id: a.id, version: a.version, checksum: a.checksum, counts: t.counts });
  }
  analytics.sort((a, b) => cmp(a.id, b.id) || cmp(a.version, b.version));
  const body = {
    recordForm: RECORD_FORM,
    labels: ['descriptive', 'synthetic'],
    definition: { id: d.id, version: d.version, checksum: checksumOf(dc.text) },
    masking: { threshold: m.masking.threshold, applied: true },
    evaluationTime: r.evaluationTime,
    eligibility: { counts: m.counts, byReason: m.byReason },
    analytics,
  };
  const bytes = canonicalize(body);
  if (!bytes.ok) return refuse('CP-002');
  const record = { ...body, checksum: checksumOf(bytes.text) };
  return { ok: true, record, text: canonicalize(record).text };
}
