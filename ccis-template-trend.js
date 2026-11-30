// CCIS TEMPLATE 2, row 5.1c3: the trend form. Prototype. Synthetic data only. Not for clinical use.
//
// Pure. `trendAnalytic(spec)` builds an analytics artefact through the SDK: the latest and the previous record of one single-unit
// `quantity` field, and a descriptive direction between them (rose, unchanged, fell). No parameter, no tolerance, no conversion.
// A numeric limit, tolerance, default or suggestion in the spec is refused (CCIS-REQ-029). It writes no file and reads no clock.
import { SdkError } from './ccis-sdk.js';
import { analytics, analyticsInput, contextEntry, op, input, lit } from './ccis-sdk-analytics.js';

const refuse = (path) => { throw new SdkError('S-004', path); };
const NO_VALUE = ['limit', 'tolerance', 'threshold', 'band', 'default', 'suggested', 'suggestion', 'value', 'amount', 'parameter', 'parameters'];

export function trendAnalytic(spec) {
  const { element, field, outputId, labels, manifest, texts } = spec;
  const el = element.manifest;
  for (const k of NO_VALUE) if (k in spec) refuse(k);
  const f = (element.fields ?? []).find((x) => x.key === field);
  if (!f || f.type !== 'quantity' || !Array.isArray(f.units) || f.units.length !== 1) refuse('field');
  const [rose, unchanged, fell] = labels;
  const pick = (key, which) => analyticsInput({ key, element: el.id, field, type: 'quantity', units: f.units, onMissing: 'indeterminate', pick: which });
  return analytics({
    manifest: { ...manifest, publisher: { name: 'Synthetic test publisher' }, references: [{ id: el.id, type: 'contextual-element', version: el.version }], standard: { version: '0.2.0' }, status: 'draft', type: 'analytics-package' },
    question: texts.question,
    population: texts.population,
    intendedUsers: texts.intendedUsers,
    limitations: texts.limitations,
    context: [contextEntry({ ref: { id: el.id, range: `^${el.version}`, type: 'contextual-element' }, fields: [field] })],
    inputs: [pick('latest', 'latest'), pick('previous', 'previous')],
    parameters: [],
    conversions: [],
    operatorSet: { name: 'ccis-core-ops', version: '0.2.0' },
    computation: [{ output: outputId, expr: op('if', op('gt', input('latest'), input('previous')), lit(rose), op('if', op('lt', input('latest'), input('previous')), lit(fell), lit(unchanged))) }],
    outputs: [{ id: outputId, kind: 'classification', labels: [rose, unchanged, fell], states: ['indeterminate'], carries: ['warnings', 'limitations', 'missingDataNotes'] }],
    interpretation: texts.interpretation,
    executionProfile: { maxSteps: 1000, maxDepth: 24, maxOutputBytes: 65536 },
    evidence: { statement: 'No evidence is claimed. None has been reviewed.', sources: [] },
    provenance: texts.provenance,
  });
}

// The one analytic this row ships: body temperature compared with the previous recorded value. Descriptive only.
export const temperatureDirectionSpec = (element) => ({
  element,
  field: 'temp',
  outputId: 'tempDirection',
  labels: ['rose', 'unchanged', 'fell'],
  manifest: { id: 'core.vitals-temperature-direction', name: 'Vital signs: temperature compared with the previous recorded value', version: '0.1.0' },
  texts: {
    question: 'For this case, is the latest recorded temperature higher than, equal to or lower than the previous recorded temperature?',
    population: 'Any case with the vital signs element applied. Narrowing is for the local clinician to declare.',
    intendedUsers: ['Local reviewers of care processes'],
    limitations: {
      statement: 'Compares two recorded temperatures with each other. It is not decision support and not an alert.',
      items: [
        'No limit, tolerance or band is given or suggested. Unchanged means exactly equal; no rounding is added.',
        'Records are ordered by effective time. A tie for latest or for second place, fewer than two records, or a missing, unknown or not collected record gives indeterminate.',
        'A record whose unit is not Cel makes the whole run refuse, so no output is given; no record is converted.',
      ],
    },
    interpretation: {
      meaning: 'Compared with the previous recorded value, the latest recorded temperature is higher (rose), exactly equal (unchanged) or lower (fell). A missing, unknown, not collected, not applicable, tied or unreadable record gives indeterminate, never unchanged.',
      prohibited: [
        'Do not read any label as improvement, deterioration, normal, abnormal, fever or a diagnosis.',
        'Do not use any output as a recommendation, alert or order.',
      ],
    },
    provenance: { origin: 'Synthetic demonstration for the ecosystem prototype (row 5.1c3).', basis: 'None. No clinical source and no clinical review (ED-2 pending).' },
  },
});
