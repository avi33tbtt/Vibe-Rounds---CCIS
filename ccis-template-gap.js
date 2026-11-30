// CCIS TEMPLATE 4, row 5.2a: the monitoring-gap form. Prototype. Synthetic data only. Not for clinical use.
//
// Pure. `gapAnalytic(spec)` builds an analytics artefact through the SDK: the time from the effective time of the latest record of one
// field to the evaluation time, compared with one `duration` parameter that is declared, disabled and never given a value here.
// It writes no file and reads no clock: evaluation time is an input to the run. A numeric gap, default or suggestion in the spec is
// refused (CCIS-REQ-029); so is a field the element does not declare.
import { SdkError } from './ccis-sdk.js';
import { analytics, analyticsInput, parameter, contextEntry, op, param, lit, recordTime, runTime } from './ccis-sdk-analytics.js';

const refuse = (path) => { throw new SdkError('S-004', path); };
const NO_VALUE = ['value', 'default', 'suggested', 'suggestion', 'amount'];

export function gapAnalytic(spec) {
  const { element, field, gap, outputId, labels, manifest, texts } = spec;
  const el = element.manifest;
  const f = (element.fields ?? []).find((x) => x.key === field);
  if (!f || f.type !== 'quantity' || !Array.isArray(f.units) || f.units.length !== 1) refuse('field');
  for (const k of NO_VALUE) if (k in gap) refuse(`gap.${k}`);
  if (gap.enabledByDefault !== undefined) refuse('gap.enabledByDefault');
  if (!Array.isArray(gap.units) || gap.units.length !== 1 || gap.units[0] !== 'min') refuse('gap.units');
  const [within, exceeded] = labels;
  const since = op('time-diff', recordTime(field), runTime());
  return analytics({
    manifest: { ...manifest, publisher: { name: 'Synthetic test publisher' }, references: [{ id: el.id, type: 'contextual-element', version: el.version }], standard: { version: '0.2.0' }, status: 'draft', type: 'analytics-package' },
    question: texts.question,
    population: texts.population,
    intendedUsers: texts.intendedUsers,
    limitations: texts.limitations,
    context: [contextEntry({ ref: { id: el.id, range: `^${el.version}`, type: 'contextual-element' }, fields: [field] })],
    inputs: [analyticsInput({ key: field, element: el.id, field, type: 'quantity', units: f.units, onMissing: 'indeterminate', pick: 'latest' })],
    parameters: [parameter({ ...gap, kind: 'duration', enabledByDefault: false, units: gap.units })],
    conversions: [],
    operatorSet: { name: 'ccis-core-ops', version: '0.2.0' },
    computation: [{
      output: outputId,
      // A record dated after the evaluation time is a conflict (as row E6), never within-gap. Equal to the gap is within.
      expr: op('if', op('not', op('is-present', param(gap.id))), lit('parameter-not-enabled'),
        op('if', op('gt', recordTime(field), runTime()), lit('conflict'),
          op('if', op('gt', since, param(gap.id)), lit(exceeded), lit(within)))),
    }],
    outputs: [{ id: outputId, kind: 'classification', labels: [within, exceeded], states: ['parameter-not-enabled', 'indeterminate', 'conflict'], carries: ['warnings', 'limitations', 'missingDataNotes'] }],
    interpretation: texts.interpretation,
    executionProfile: { maxSteps: 1000, maxDepth: 24, maxOutputBytes: 65536 },
    evidence: { statement: 'No evidence is claimed. None has been reviewed.', sources: [] },
    provenance: texts.provenance,
  });
}

// The one analytic this row ships: time since the latest recorded temperature, against a gap a local clinician supplies. Descriptive only.
export const temperatureRecordingGapSpec = (element) => ({
  element,
  field: 'temp',
  outputId: 'tempRecordingGap',
  labels: ['within-gap', 'gap-exceeded'],
  manifest: { id: 'core.vitals-temperature-recording-gap', name: 'Vital signs: time since the latest recorded temperature compared with a local gap', version: '0.1.0' },
  gap: {
    id: 'maxGap',
    label: 'Longest time since the latest recorded temperature',
    units: ['min'],
    allowedRange: { min: 0, max: 525600 },
    suppliedBy: 'Local clinician (role, not yet named)',
    note: 'The allowed range is a technical bound of the format. It is not a clinical value and not a suggestion.',
  },
  texts: {
    question: 'For this case, is the time since the latest recorded temperature within or longer than a gap that a local clinician has set?',
    population: 'Any case with the vital signs element applied. Narrowing is for the local clinician to declare.',
    intendedUsers: ['Local reviewers of care processes'],
    limitations: {
      statement: 'Describes the time since a recorded temperature. It is not decision support, not a reminder and not an alert.',
      items: [
        'The gap ships disabled. No gap length is given or suggested by this package; a local clinician supplies and enables it, in minutes.',
        'Only the latest record is read, by its effective time. Two records with the same latest time, or a missing, unknown, not collected or not applicable record, give indeterminate: unknown is never read as a long gap or a short one.',
        'A record whose unit is not Cel makes the whole run refuse, so no output is given. A gap supplied in a unit other than minutes is refused. No unit conversion is part of this package.',
      ],
    },
    interpretation: {
      meaning: 'Only when a local clinician has enabled the gap, whether the time from the effective time of the latest recorded temperature to the evaluation time is longer than the gap (gap-exceeded) or not (within-gap). Equal to the gap is within-gap. Without a supplied gap the answer is parameter-not-enabled. A record dated after the evaluation time is a conflict. A missing, unknown, not collected, not applicable, tied or unreadable record gives indeterminate, never gap-exceeded and never within-gap.',
      prohibited: [
        'Do not read either label as overdue, missed care, a quality or timeliness measure of care, or a statement that a temperature is needed.',
        'Do not read either label as normal, abnormal or a diagnosis.',
        'Do not use any output as a recommendation, alert or order.',
      ],
    },
    provenance: { origin: 'Synthetic demonstration for the prototype (row 5.2a).', basis: 'None. No clinical source and no clinical review (ED-2 pending).' },
  },
});
