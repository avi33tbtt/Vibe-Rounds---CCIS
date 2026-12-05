// RUN SUMMARY (plan row U3.7a): a run record in, three lists and a provenance footer out. Prototype. Synthetic data only. Not for clinical use.
//
//   runSummary(record, { conceptLabel }?) -> { state: 'none'|'failed'|'completed', title, headline, recorded, missing, notEnabled, footer, note }
//
// Pure: no DOM, clock, storage or network. It lists NAMES only: no measured value, no count, no total, no verdict and no advice,
// so it can never show a number the record does not hold. Missing is not absent: an entry recorded as absent, unknown or not
// collected is said as that. Status words come from ccis-status-words.json; concept labels come in through options.
// Wording is draft-unreviewed. Text from a record is untrusted: control characters become spaces and long text is cut.
import { labelOf, statusByState } from './ccis-status-words.js';
import { labelFirst } from './ccis-concept-labels.js';

export const MAX_ITEMS = 40;
const MAX_TEXT = 160;
const S_TITLE = 'Run summary';
const S_NONE = 'No run yet.';
const S_FAILED = 'The run failed. There are no results to summarise.';
const S_DONE = 'What this run found in the record.';
const S_MORE = 'More items are not shown on this page; see the analysis result file.';
const S_NOTE = 'Descriptive only. Not a recommendation. A missing entry is not the same as an absent finding. Prototype. Synthetic data only. Not for clinical use.';
export const EMPTY_SENTENCES = Object.freeze({ recorded: 'Nothing is listed as recorded.', missing: 'Nothing is listed as missing.', notEnabled: 'Nothing is listed as not enabled.' });

const STATE_SAYS = Object.freeze({ absent: 'recorded as absent', unknown: 'recorded as unknown', 'not-collected': 'recorded as not collected' });
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const arr = (v) => (Array.isArray(v) ? v : []);
const clean = (v) => {
  if (typeof v !== 'string') return '';
  // eslint-disable-next-line no-control-regex
  const s = v.replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ').replace(/\s+/g, ' ').trim();
  return s.length > MAX_TEXT ? `${s.slice(0, MAX_TEXT)}...` : s;
};
const capped = (items) => {
  const all = [...new Set(items.filter((s) => s !== ''))];
  return all.length > MAX_ITEMS ? [...all.slice(0, MAX_ITEMS), S_MORE] : all;
};
const resultName = (r) => [clean(r['x-analytic']), clean(r.outputId)].filter(Boolean).join(' / ') || 'an unnamed result';
const refName = (r) => (isObj(r) ? [clean(r.id), clean(r.version)].filter(Boolean).join(' ') : '');

const empty = (state, headline) => ({ state, title: S_TITLE, headline, recorded: [], missing: [], notEnabled: [], footer: [], note: S_NOTE });

function footerOf(rec) {
  const lines = [];
  const add = (name, value) => { const v = clean(value); if (v !== '') lines.push(`${name}: ${v}`); };
  add('Analysis result id', rec.id);
  add('Pathway', refName(rec.package));
  for (const a of arr(rec['x-analytics'])) add('Analysis', refName(a));
  add('Evaluation time', rec.evaluationTime?.value);
  add('Software', refName({ id: 'CCIS engine', version: rec.engine?.version }));
  add('Standard version', rec.standard?.version);
  add('Case snapshot fingerprint', rec['x-checksums']?.envelope);
  add('Results fingerprint', rec['x-checksums']?.results);
  return lines;
}

export function runSummary(record, options = {}) {
  if (!isObj(record)) return empty('none', S_NONE);
  if (record.status === 'failed') return { ...empty('failed', S_FAILED), footer: footerOf(record) };
  const lookup = typeof options.conceptLabel === 'function' ? options.conceptLabel : () => undefined;
  const name = (id) => clean(labelFirst(lookup(id), clean(id))) || 'an unnamed item';

  const recorded = [];
  const missing = [];
  const notEnabled = [];
  for (const o of arr(record.snapshot?.observations)) {
    if (!isObj(o) || typeof o.concept?.id !== 'string') continue;
    if (o.state === undefined || o.state === 'present') recorded.push(name(o.concept.id));
    else missing.push(`${name(o.concept.id)}: ${Object.hasOwn(STATE_SAYS, o.state) ? STATE_SAYS[o.state] : `recorded only as "${clean(o.state)}"`}`);
  }
  for (const r of arr(record.results)) {
    if (!isObj(r) || r.state === undefined || r.state === null) continue;
    const status = statusByState(r.state);
    const notes = arr(r.missingDataNotes).map(clean).filter(Boolean).join(' ');
    const line = `${resultName(r)}: ${status ? status.label : labelOf('unreadable')}${notes ? `. ${notes}` : ''}`;
    if (r.state === 'parameter-not-enabled') notEnabled.push(line);
    else if (r.state !== 'not-applicable') missing.push(line);
  }
  for (const i of arr(record['x-plan']?.items)) {
    if (!isObj(i) || i.action === 'run') continue;
    missing.push(`${refName(i) || 'an unnamed item'}: not run${clean(i.outcome) ? ` (${clean(i.outcome)})` : ''}`);
  }
  if (isObj(record['x-omitted'])) for (const k of Object.keys(record['x-omitted'])) missing.push(`${clean(k)}: some output left out`);
  for (const p of arr(record.parameters)) if (isObj(p) && p.enabled === false) notEnabled.push(`Local setting not enabled: ${clean(p.id) || 'unnamed'}`);

  return {
    state: 'completed', title: S_TITLE, headline: S_DONE,
    recorded: capped(recorded), missing: capped(missing), notEnabled: capped(notEnabled), footer: footerOf(record), note: S_NOTE,
  };
}
