// BROWSER APP, row 4.6a: pure clinician model. Prototype. Synthetic data only. Not for clinical use.
//
// A plain reading of a run: what is documented, what needs data, what cannot be given, and why. No verdict,
// no score, no threshold. No DOM, clock, storage or network. Reads record.results itself (the results model
// drops each result's state). An unknown state is never shown as documented. recordIds, the snapshot and the
// context are never copied.

import { displayOf, RESULTS_SENTENCES } from './ccis-app-results.js';

const S_NONE = 'No run yet.';
const S_FAILED = 'The run failed. No results.';
const S_NO_SHOWN = 'No value shown.';
const S_UNREADABLE = 'Not displayed: unknown result state.';
const S_NOTE = 'Descriptive only. Not a recommendation. Prototype. Synthetic data only. Not for clinical use.';
const TEXT = Object.freeze({
  documented: 'Documented in the record.',
  'needs-data': 'Needs data that is not in the record.',
  indeterminate: 'Cannot be given from the record.',
  conflict: 'The record holds conflicting entries.',
  'not-applicable': 'Does not apply to this record.',
  'setting-off': 'Needs a local setting that is switched off.',
  unreadable: S_UNREADABLE,
});
const BY_STATE = Object.freeze({ 'needs-data': 'needs-data', indeterminate: 'indeterminate', conflict: 'conflict', 'not-applicable': 'not-applicable', 'parameter-not-enabled': 'setting-off' });
const COUNT_KEY = Object.freeze({ documented: 'documented', 'needs-data': 'needsData', indeterminate: 'indeterminate', conflict: 'conflict', 'not-applicable': 'notApplicable', 'setting-off': 'settingOff', unreadable: 'unreadable' });

export const CLINICIAN_SENTENCES = Object.freeze([S_NONE, S_FAILED, S_NO_SHOWN, S_NOTE, ...Object.values(TEXT)]);

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const arr = (v) => (Array.isArray(v) ? v : []);
const text = (v) => (typeof v === 'string' ? v : v === undefined || v === null ? '' : String(v));

const empty = (state, headline) => ({
  state, headline, counts: Object.fromEntries(Object.values(COUNT_KEY).map((k) => [k, 0])), rows: [], missing: [], note: S_NOTE,
});

export function clinicianModel(run) {
  if (!isObj(run) || !isObj(run.record)) return empty('none', S_NONE);
  const rec = run.record;
  if (rec.status === 'failed') return empty('failed', S_FAILED);

  const counts = Object.fromEntries(Object.values(COUNT_KEY).map((k) => [k, 0]));
  const rows = [];
  for (const r of arr(rec.results)) {
    if (!isObj(r)) continue;
    let status;
    let shown = S_NO_SHOWN;
    if (r.state === undefined || r.state === null) {
      const d = displayOf(r);
      if (typeof d === 'object') { status = 'documented'; shown = `Table: ${d.rows.length} rows.`; }
      else if (d === RESULTS_SENTENCES[2] || d === RESULTS_SENTENCES[3]) status = 'unreadable';
      else { status = 'documented'; shown = d; }
    } else status = BY_STATE[r.state] || 'unreadable';
    counts[COUNT_KEY[status]] += 1;
    rows.push({ analytic: text(r['x-analytic']), outputId: text(r.outputId), status, statusText: TEXT[status], shown, why: arr(r.missingDataNotes).filter((n) => typeof n === 'string') });
  }

  const missing = arr(run.skipped).filter(isObj).map((s) => ({
    id: text(s.id), version: text(s.version),
    reason: [text(s.outcome), arr(s.reasons).map(text).join(', ')].filter((x) => x !== '').join(': '),
  }));
  if (isObj(rec['x-omitted'])) for (const k of Object.keys(rec['x-omitted'])) missing.push({ id: k, version: '', reason: 'omitted' });

  return {
    state: 'completed',
    headline: `${rows.length} results: ${counts.documented} documented, ${counts.needsData} need data, ${counts.indeterminate} cannot be given.`,
    counts, rows, missing, note: S_NOTE,
  };
}
