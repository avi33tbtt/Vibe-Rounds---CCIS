// Row 5.2c0: writes core.follow-up through the SDK. Records a written-down follow-up time and arrangement, never computes or interprets them.
//   node scripts/build-ecosystem-core-follow-up.js
// Synthetic data only. Not for clinical use. No network, no clock.
import { writeFileSync, mkdirSync } from 'node:fs';
import { element } from '../ccis-sdk-element.js';
import { OUT, text } from './build-ecosystem-terms.js';

const E_A = ['absent', 'unknown', 'not-collected', 'not-applicable', 'entered-in-error'];
const SRC = ['clinician-entered', 'imported'];
const one = { min: 0, max: 1 };

export const ELEMENT = {
  id: 'core.follow-up', name: 'Follow-up',
  purpose: 'Records whether a follow-up is written down and the time recorded for it. It does not say when follow-up should happen.',
  fields: [
    { key: 'followUpDueTime', label: 'Recorded follow-up time', type: 'datetime', timeSemantics: 'event-time', cardinality: one, epistemic: E_A, sourceClasses: SRC,
      constraints: ['The time someone wrote down for follow-up. It is never calculated here. A date without a time stays as given.'] },
    { key: 'followUpArranged', label: 'Follow-up arranged (recorded)', type: 'boolean', cardinality: one, epistemic: E_A, sourceClasses: SRC,
      constraints: ['Only that an arrangement is written down, never what it is.'] }],
};

export function build(e = ELEMENT) {
  return element({
    manifest: { id: e.id, name: e.name, type: 'contextual-element', version: '0.1.0', publisher: { name: 'Synthetic test publisher' }, standard: { version: '0.2.0' }, status: 'draft' },
    intent: { purpose: e.purpose, setting: 'Any clinical setting in the synthetic demo.', population: 'Synthetic demo cases only.', exclusions: [], rationale: 'Recorded values only; no interval, default or schedule rule.' },
    fields: e.fields,
    provenance: { origin: 'Synthetic demo content for the ecosystem prototype.', basis: 'Chunk 5.2c0; clinician review pending (ED-2).' },
  });
}

if (process.argv[1]?.endsWith('build-ecosystem-core-follow-up.js')) {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(new URL(`${ELEMENT.id}.element.json`, OUT), text(build()));
}
