// STATUS BADGE (plan row U3.5a): one result status to { id, icon, word, cls, meaning }. Prototype. Synthetic data only. Not for clinical use.
//
// Pure: no DOM, clock, storage or network. The word and the meaning come from ccis-status-words.json (via ccis-status-words.js), so
// the wording is written once. The icon and the class are display only. Status is shown by icon + word + colour, never colour alone.
// A status that is not listed shows as "Unreadable" and the given text is never echoed, so hostile text cannot reach a screen.
import { statusById, statusByState } from './ccis-status-words.js';

const LOOK = Object.freeze({
  documented: { icon: '✓', cls: 'badge badge-ok' },
  'needs-data': { icon: '…', cls: 'badge badge-info' },
  indeterminate: { icon: '?', cls: 'badge badge-warn' },
  conflict: { icon: '≠', cls: 'badge badge-bad' },
  'not-applicable': { icon: '–', cls: 'badge' },
  'setting-off': { icon: '○', cls: 'badge badge-warn' },
  unreadable: { icon: '!', cls: 'badge badge-bad' },
});

const make = (row) => Object.freeze({ id: row.id, icon: LOOK[row.id].icon, word: row.label, cls: LOOK[row.id].cls, meaning: row.meaning });

// By status id ('needs-data'); anything not listed is the 'unreadable' badge.
export const statusBadge = (id) => make(statusById(typeof id === 'string' ? id : '') ?? statusById('unreadable'));
// By run-record result state ('parameter-not-enabled'); a state not listed is the 'unreadable' badge.
export const badgeForState = (state) => make(statusByState(state) ?? statusById('unreadable'));
export const BADGE_IDS = Object.freeze(Object.keys(LOOK));
