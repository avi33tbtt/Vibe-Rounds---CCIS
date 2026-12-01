// The result status words, read from ccis-status-words.json (plan row U1.6). Prototype. Synthetic data only. Not for clinical use.
//
// One file holds the wording; the CCIS screens (guidance, clinician view, compatibility sentences) read it here and
// the EMR holds a byte copy of the JSON. No DOM, clock, storage or network. The only import is the JSON itself.

import data from './ccis-status-words.json' with { type: 'json' };

const deepFreeze = (o) => { for (const v of Object.values(o)) if (v !== null && typeof v === 'object') deepFreeze(v); return Object.freeze(o); };

export const STATUS_WORDING = deepFreeze(JSON.parse(JSON.stringify(data.wording)));
export const STATUSES = deepFreeze(JSON.parse(JSON.stringify(data.statuses)));

const byId = new Map(STATUSES.map((s) => [s.id, s]));
const byState = new Map(STATUSES.filter((s) => s.state !== null).map((s) => [s.state, s]));

// The status row for a status id ('needs-data') or undefined.
export const statusById = (id) => byId.get(id);
// The status row for a run-record result state ('parameter-not-enabled'), or undefined for a state not listed.
export const statusByState = (state) => (typeof state === 'string' ? byState.get(state) : undefined);
// The label for a status id, or the id itself when it is not listed.
export const labelOf = (id) => (byId.get(id) ? byId.get(id).label : String(id));
