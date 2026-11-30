// CCIS TEMPLATE 6, row 5.2c1: the recorded follow-up time position. Prototype. Synthetic data only. Not for clinical use.
//
// Pure. `followUpTimeAnalytic(spec)` builds an analytics artefact through the SDK: where the latest recorded follow-up time of one
// `datetime` field sits against the evaluation time. It carries no parameter, no interval, no number and no schedule rule, and no
// clinical meaning of "due". It writes no file and reads no clock: evaluation time is an input to the run. A numeric value, limit,
// default, interval or suggestion in the spec is refused (CCIS-REQ-029); so is a field the element does not declare as `datetime`.
import { SdkError } from './ccis-sdk.js';
import { analytics, analyticsInput, contextEntry, op, input, lit, runTime } from './ccis-sdk-analytics.js';

const refuse = (path) => { throw new SdkError('S-004', path); };
const NO_VALUE = ['value', 'default', 'suggested', 'suggestion', 'amount', 'limit', 'interval', 'parameter', 'parameters'];

export function followUpTimeAnalytic(spec) {
  const { element, field, outputId, labels, manifest, texts } = spec;
  const el = element.manifest;
  const f = (element.fields ?? []).find((x) => x.key === field);
  if (!f || f.type !== 'datetime') refuse('field');
  for (const k of NO_VALUE) if (k in spec) refuse(k);
  if (!Array.isArray(labels) || labels.length !== 2) refuse('labels');
  const [notReached, reached] = labels;
  return analytics({
    manifest: { ...manifest, publisher: { name: 'Synthetic test publisher' }, references: [{ id: el.id, type: 'contextual-element', version: el.version }], standard: { version: '0.2.0' }, status: 'draft', type: 'analytics-package' },
    question: texts.question,
    population: texts.population,
    intendedUsers: texts.intendedUsers,
    limitations: texts.limitations,
    context: [contextEntry({ ref: { id: el.id, range: `^${el.version}`, type: 'contextual-element' }, fields: [field] })],
    inputs: [analyticsInput({ key: field, element: el.id, field, type: 'datetime', onMissing: 'indeterminate', pick: 'latest' })],
    parameters: [],
    conversions: [],
    operatorSet: { name: 'ccis-core-ops', version: '0.2.0' },
    computation: [{
      output: outputId,
      // Equal to the evaluation time is reached. A missing, unknown, tied or unreadable time stays unknown (three-valued), never a label.
      expr: op('if', op('ge', runTime(), input(field)), lit(reached), lit(notReached)),
    }],
    outputs: [{ id: outputId, kind: 'classification', labels: [notReached, reached], states: ['indeterminate'], carries: ['warnings', 'limitations', 'missingDataNotes'] }],
    interpretation: texts.interpretation,
    executionProfile: { maxSteps: 1000, maxDepth: 24, maxOutputBytes: 65536 },
    evidence: { statement: 'No evidence is claimed. None has been reviewed.', sources: [] },
    provenance: texts.provenance,
  });
}

// The one analytic this row ships: the recorded follow-up time against the evaluation time. Descriptive only.
export const followUpTimePositionSpec = (element) => ({
  element,
  field: 'followUpDueTime',
  outputId: 'followUpTimePosition',
  labels: ['recorded-time-not-reached', 'recorded-time-reached'],
  manifest: { id: 'core.follow-up-recorded-time-position', name: 'Follow-up: where the recorded follow-up time sits against the evaluation time', version: '0.1.0' },
  texts: {
    question: 'For this case, is the recorded follow-up time at or before the evaluation time, or after it?',
    population: 'Any case with the follow-up element applied. Narrowing is for the local clinician to declare.',
    intendedUsers: ['Local reviewers of care processes'],
    limitations: {
      statement: 'Describes where a written-down time sits against the evaluation time. It is not decision support, not a reminder and not an alert.',
      items: [
        'No interval, schedule or default is part of this package. The recorded time is whatever was written down; nothing here says when follow-up should happen.',
        'Only the latest record is read, by its effective time. Two records with the same latest time, or a missing, unknown, not collected or not applicable record, give indeterminate: unknown is never read as reached or not reached.',
        'A recorded time that cannot be read, or a run with no evaluation time, gives indeterminate. Nothing is guessed.',
      ],
    },
    interpretation: {
      meaning: 'Whether the recorded follow-up time is at or before the evaluation time (recorded-time-reached; equal is reached) or after it (recorded-time-not-reached). A missing, unknown, not collected, not applicable, tied or unreadable record, or no evaluation time, gives indeterminate, never reached and never not reached.',
      prohibited: [
        'Do not read either label as overdue, missed care, a duty, or a statement that follow-up is needed or has happened.',
        'Do not read either label as normal, abnormal or a diagnosis.',
        'Do not use any output as a recommendation, alert or order.',
      ],
    },
    provenance: { origin: 'Synthetic demonstration for the prototype (row 5.2c1).', basis: 'None. No clinical source and no clinical review (ED-2 pending).' },
  },
});
