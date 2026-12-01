// CCIS compatibility in plain words (plan row U1.5a). Prototype. Synthetic data only. Not for clinical use.
//
// Pure and bundle-safe: the only import is ccis-status-words.js (row U1.6); no DOM, clock, storage or network. Same input, same output.
//
//   compatSentences(result, options?) -> [{ id, kind, text }]
//
// `result` is what resolveCompatibility returns ({ pathway, packages }). Each sentence says what the check found
// about THIS case, before any run, in words a clinician reads. The wording is a DRAFT (see WORDS_STATUS).
//
// - It reads outcomes, checks and `missingData` only. It never reads a patient value; ids and keys it names are
//   cut to MAX_NAME characters and stripped of control characters, and the page shows them with textContent only.
// - Missing is not absent: an entry recorded as absent, unknown or not collected is said as that, never as "normal".
// - No verdict, no advice, no threshold. Plain labels for keys come in through options (row U1.7); without them
//   the key or id is shown as it is written.
// - The status words ("Needs data", "Setting off") come from ccis-status-words.json, the one shared file (row U1.6).

export const WORDS_STATUS = Object.freeze({ status: 'draft-unreviewed', reviewer: null });
export const MAX_NAME = 80;
export const MAX_SENTENCES = 25;

import { labelOf } from './ccis-status-words.js';

export const STATUS_WORDS = Object.freeze({ needsData: labelOf('needs-data'), settingOff: labelOf('setting-off') });

// What a failed check means for the person reading, one fixed phrase per check name (CHECK_NAMES in ccis-compat.js).
export const CHECK_PHRASES = Object.freeze({
  artefact: 'a needed item is not available here',
  semantic: 'the items do not agree with each other or with the case',
  schema: 'a file is not in the form this software reads',
  'data-readiness': 'the case does not hold what is needed',
  runtime: 'this software version cannot run it',
  assurance: 'its approval status does not allow this use',
});

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const arr = (x) => (Array.isArray(x) ? x : []);
const text = (x) => (typeof x === 'string' ? x : '');

// A name from data: control characters become spaces, long names are cut, an empty name becomes a fixed word.
export function safeName(v, fallback = 'an unnamed item') {
  // eslint-disable-next-line no-control-regex
  const s = text(v).replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ').replace(/\s+/g, ' ').trim();
  if (s === '') return fallback;
  return s.length > MAX_NAME ? `${s.slice(0, MAX_NAME)}...` : s;
}

const STATE_SAYS = Object.freeze({
  absent: 'recorded as absent',
  unknown: 'recorded as unknown',
  'not-collected': 'recorded as not collected',
});
const stateSays = (s) => (Object.hasOwn(STATE_SAYS, s) ? STATE_SAYS[s] : `recorded only as "${safeName(s, 'an unrecognised state')}"`);
const joinWords = (parts) => (parts.length <= 1 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`);

const MAX_LISTED = 6;
// "a, b and c", or the first MAX_LISTED then "and N more".
function listed(list) {
  const names = [...new Set(list)];
  if (names.length <= MAX_LISTED) return joinWords(names);
  return `${names.slice(0, MAX_LISTED).join(', ')} and ${names.length - MAX_LISTED} more`;
}

// One sentence per kind of gap, so a pathway with ten missing inputs gives one line, not ten.
function inputSentences(missing, who, label) {
  const out = [];
  const none = [];
  const some = new Map(); // wording of what was recorded -> names
  const fallback = [];
  const needs = [];
  for (const m of missing) {
    const name = label(m);
    const observed = arr(m.observed).filter((s) => typeof s === 'string');
    if (m.onMissing === 'needs-data') needs.push({ name, observed }); else fallback.push({ name, observed, onMissing: m.onMissing });
  }
  const say = (group, tail) => {
    const empty = group.filter((g) => g.observed.length === 0).map((g) => g.name);
    if (empty.length) none.push([empty, tail]);
    for (const g of group.filter((x) => x.observed.length > 0)) {
      const k = `${joinWords(g.observed.map(stateSays))}|${tail}`;
      some.set(k, [...(some.get(k) || []), g.name]);
    }
  };
  say(needs, `so ${who} will say "${STATUS_WORDS.needsData}"`);
  for (const [names, tail] of none.splice(0)) out.push({ kind: 'data', text: `This case has no recorded ${listed(names)}, ${tail}.` });
  for (const [k, names] of some) {
    const [how, tail] = k.split('|');
    out.push({ kind: 'data', text: `This case has ${listed(names)} ${how} only, ${tail}.` });
  }
  if (fallback.length) {
    const results = [...new Set(fallback.map((g) => safeName(g.onMissing, 'fallback')))];
    out.push({ kind: 'data', text: `This case has no usable ${listed(fallback.map((g) => g.name))}, so ${who} will show "${results.join('", "')}" for ${new Set(fallback.map((g) => g.name)).size === 1 ? 'it' : 'them'}.` });
  }
  return out;
}

function entrySentences(entry, opts) {
  const out = [];
  if (!isObj(entry)) return out;
  const isPath = text(entry.ref?.type) === 'pathway';
  const id = safeName(entry.ref?.id);
  const who = isPath ? `the pathway "${id}"` : `results from "${id}"`;
  const label = (m) => safeName(opts.conceptLabel(text(m.concept), text(m.key)), 'an unnamed item');

  const findings = arr(entry.checks).flatMap((c) => arr(c?.findings).map((f) => ({ check: text(c.name), reason: text(f?.reason) })));
  const failed = arr(entry.checks).filter((c) => isObj(c) && (c.state === 'not-met' || c.state === 'not-evaluable'));

  if (entry.outcome === 'not-eligible' || entry.outcome === 'incompatible') {
    for (const c of failed) {
      const phrase = Object.hasOwn(CHECK_PHRASES, c.name) ? CHECK_PHRASES[c.name] : 'one of its checks did not pass';
      out.push({ kind: 'blocked', text: `${isPath ? 'The pathway' : 'The analysis'} "${id}" cannot run: ${phrase}.` });
    }
    if (failed.length === 0) out.push({ kind: 'blocked', text: `"${id}" cannot run, and this page does not recognise the reason.` });
    return out;
  }

  if (findings.some((f) => f.reason === 'CMP-4-01')) {
    out.push({ kind: 'data', text: `No case has been loaded, so ${who} will say "${STATUS_WORDS.needsData}".` });
  } else {
    out.push(...inputSentences(arr(entry.missingData).filter(isObj), who, label));
  }
  const names = arr(entry.checks).flatMap((c) => arr(c?.findings)).filter((f) => isObj(f) && f.reason === 'CMP-4-04')
    .map((f) => { const m = /^The parameter "([\s\S]*)" is not enabled\.$/.exec(text(f.detail)); return m ? safeName(m[1]) : null; });
  if (names.length) {
    const known = names.filter((n) => n !== null);
    out.push({ kind: 'setting', text: `${known.length ? `${names.length === 1 ? 'A local setting' : 'Local settings'} (${listed(known)})` : 'A local setting'} ${names.length === 1 ? 'is' : 'are'} switched off, so ${who} that need ${names.length === 1 ? 'it' : 'them'} will say "${STATUS_WORDS.settingOff}".` });
  }
  return out;
}

export function compatSentences(result, options = {}) {
  const opts = { conceptLabel: typeof options.conceptLabel === 'function' ? options.conceptLabel : (concept, key) => key || concept };
  if (!isObj(result)) return [];
  const entries = [result.pathway, ...arr(result.packages)].filter(isObj);
  const all = entries.flatMap((e) => entrySentences(e, opts));
  const seen = new Set();
  const unique = all.filter((s) => (seen.has(s.text) ? false : (seen.add(s.text), true)));
  if (unique.length === 0) {
    if (entries.length > 0 && entries.every((e) => e.outcome === 'compatible')) return [{ kind: 'ok', text: 'Nothing is missing for this case.' }];
    return [];
  }
  const kept = unique.slice(0, MAX_SENTENCES);
  if (unique.length > kept.length) kept.push({ kind: 'more', text: `and ${unique.length - kept.length} more.` });
  return kept.map((s, i) => ({ id: `s${i + 1}`, kind: s.kind, text: s.text }));
}
