// The plain-language error text as data, read from ccis-plain-errors.json (plan row U2.5d). Prototype. Synthetic data only. Not for clinical use.
// ccis-plain-errors.js (lookup) and the JSON are byte copies from Studio; see ccis-plain-errors-source.json. No DOM, clock, storage or network.
// Wording is draft-unreviewed until a clinician decides it (U2.2, U2.6).
//
// CODE GUARD. The master file is keyed by code alone, and one family of codes is used for two different things: Studio's `R-001`..`R-013`
// mean rule-form problems, while CCIS's own `R-001`.. mean remote-load and run-planner refusals. So CCIS only looks up the families whose
// meaning is the same in both apps: `M-` (shared library), `S-` (item parts), `CCIS-V<layer>-` (validator rules) and `CCIS-C-` (build refusals).
// Any other code, `R-` included, gets nothing here, and the screen keeps the sentence the program already gave.

import raw from './ccis-plain-errors.json' with { type: 'json' };
import { parsePlainErrors, lookup as lookupAny, describe as describeAny } from './ccis-plain-errors.js';

const parsed = parsePlainErrors(JSON.parse(JSON.stringify(raw)));
if (parsed.errors) throw new Error(`ccis-plain-errors.json is not valid: ${parsed.errors.join('; ')}`);

export const PLAIN_ERRORS = parsed;
export const SHARED_CODE = /^(?:M-\d{3}|S-\d{3}|CCIS-V[1-8]-\d{3}|CCIS-C-\d{3})$/;

// The entry for a code CCIS may explain; undefined for any other code (including `R-` codes) and for a code the file lacks.
export function plainFor(code) {
  if (typeof code !== 'string' || !SHARED_CODE.test(code)) return undefined;
  return lookupAny(PLAIN_ERRORS, code);
}

// Three plain sentences for a code, or null when CCIS has nothing to say about it (the caller keeps its own sentence).
export function plainSentences(code) {
  const e = plainFor(code);
  return e ? { what: e.what, why: e.why, next: e.next } : null;
}
export { describeAny as describe };
