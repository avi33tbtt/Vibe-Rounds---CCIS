// CCIS tour "How to read a result" (plan row U4.7). Prototype. Synthetic data only. Not for clinical use. Wording is `draft-unreviewed` (U2.2, U2.6).
// The step text is built from the guidance block (ccis-app-guidance.js) and the shared status words, so the tour cannot say anything the screen's own guidance does not say.
// It describes the screen and the record. It gives no verdict, no value, no threshold and no advice. Nothing is stored (D-U3).
import { GUIDANCE } from './ccis-app-guidance.js';
import { statusById } from './ccis-status-words.js';

const section = (id) => GUIDANCE.sections.find((s) => s.id === id).items;
const sentence = (id) => { const s = statusById(id); return `${s.label}: ${s.meaning}`; };
const M = { kind: 'manual' };

export const READ_RESULT_TOUR = Object.freeze({
  id: 'read-result',
  title: 'How to read a result',
  steps: [
    { id: 'open', text: 'Choose Read results in the step bar. The clinician reading is the part to read first. The marked step is where you are now.', target: '#shell-steps', nextWhen: M },
    { id: 'what', text: section('what').join(' '), target: '#clinician', nextWhen: M },
    { id: 'statuses', text: `${sentence('needs-data')} ${sentence('indeterminate')}`, target: '#clinician', nextWhen: M },
    { id: 'missing', text: section('missing').join(' '), target: '#clinician', nextWhen: M },
    { id: 'limits', text: section('limits').slice(0, 3).join(' '), target: '#clinician', nextWhen: M },
    { id: 'use', text: section('use').join(' '), target: '#clinician', nextWhen: M },
  ],
});
