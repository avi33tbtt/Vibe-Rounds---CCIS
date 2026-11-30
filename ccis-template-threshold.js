// CCIS TEMPLATE 1, row 5.1b: the threshold form. Prototype. Synthetic data only. Not for clinical use.
//
// Pure. `thresholdAnalytic(spec)` builds an analytics artefact through the SDK: one latest `quantity` input compared with one
// `quantity` limit that is declared, disabled and never given a value here. It writes no file and reads no clock.
// A numeric limit, default or suggestion in the spec is refused (CCIS-REQ-029); so is a field that is not a `quantity` of the element.
import { SdkError } from './ccis-sdk.js';
import { analytics, analyticsInput, parameter, contextEntry, conversion, conv, op, input, param, lit } from './ccis-sdk-analytics.js';

const refuse = (path) => { throw new SdkError('S-004', path); };
const NO_VALUE = ['value', 'default', 'suggested', 'suggestion', 'amount'];

export function thresholdAnalytic(spec) {
  const { element, field, limit, outputId, labels, manifest, texts } = spec;
  const el = element.manifest;
  const f = (element.fields ?? []).find((x) => x.key === field);
  if (!f || f.type !== 'quantity' || !Array.isArray(f.units) || f.units.length !== 1) refuse('field');
  for (const k of NO_VALUE) if (k in limit) refuse(`limit.${k}`);
  if (limit.enabledByDefault !== undefined) refuse('limit.enabledByDefault');
  // The limit is compared in the first unit, which is the reading's unit. Another listed unit needs a declared conversion into it, and only then.
  const { conversion: cv } = spec;
  if (limit.units[0] !== f.units[0]) refuse('limit.units');
  const others = limit.units.slice(1);
  if (others.length > 0 !== (cv !== undefined)) refuse('conversion');
  if (cv !== undefined && (cv.to !== limit.units[0] || !others.includes(cv.from))) refuse('conversion');
  const [below, atOrAbove] = labels;
  const limitIn = cv === undefined ? param(limit.id) : op('convert', param(limit.id), conv(cv.id));
  const states = ['parameter-not-enabled', 'indeterminate'];
  return analytics({
    manifest: { ...manifest, publisher: { name: 'Synthetic test publisher' }, references: [{ id: el.id, type: 'contextual-element', version: el.version }], standard: { version: '0.2.0' }, status: 'draft', type: 'analytics-package' },
    question: texts.question,
    population: texts.population,
    intendedUsers: texts.intendedUsers,
    limitations: texts.limitations,
    context: [contextEntry({ ref: { id: el.id, range: `^${el.version}`, type: 'contextual-element' }, fields: [field] })],
    inputs: [analyticsInput({ key: field, element: el.id, field, type: 'quantity', units: f.units, onMissing: 'indeterminate', pick: 'latest' })],
    parameters: [parameter({ ...limit, kind: 'quantity', enabledByDefault: false, units: limit.units })],
    conversions: cv === undefined ? [] : [conversion({ ...cv, kind: 'linear' })],
    operatorSet: { name: 'ccis-core-ops', version: '0.2.0' },
    computation: [{
      output: outputId,
      expr: op('if', op('not', op('is-present', param(limit.id))), lit('parameter-not-enabled'),
        op('if', op('ge', input(field), limitIn), lit(atOrAbove), lit(below))),
    }],
    outputs: [{ id: outputId, kind: 'classification', labels: [below, atOrAbove], states, carries: ['warnings', 'limitations', 'missingDataNotes'] }],
    interpretation: texts.interpretation,
    executionProfile: { maxSteps: 1000, maxDepth: 24, maxOutputBytes: 65536 },
    evidence: { statement: 'No evidence is claimed. None has been reviewed.', sources: [] },
    provenance: texts.provenance,
  });
}

// The one analytic this row ships: body temperature against a limit a local clinician supplies. Descriptive only.
export const temperatureVsLimitSpec = (element) => ({
  element,
  field: 'temp',
  outputId: 'tempVsLimit',
  labels: ['below-limit', 'at-or-above-limit'],
  manifest: { id: 'core.vitals-temperature-vs-limit', name: 'Vital signs: temperature compared with a local limit', version: '0.1.0' },
  conversion: { id: 'degfToCel', version: '0.1.0', from: '[degF]', to: 'Cel', factor: 0.5555555555555556, offset: -17.77777777777778 }, // (F - 32) x 5/9, a unit definition
  limit: {
    id: 'limit',
    label: 'Temperature limit',
    units: ['Cel', '[degF]'],
    allowedRange: { min: 0, max: 100 },
    suppliedBy: 'Local clinician (role, not yet named)',
    note: 'The allowed range is a plausibility bound for entry. It is not a clinical value, not a band and not a suggestion.',
  },
  texts: {
    question: 'For this case, is the latest recorded temperature below or at or above a limit that a local clinician has set?',
    population: 'Any case with the vital signs element applied. Narrowing is for the local clinician to declare.',
    intendedUsers: ['Local reviewers of care processes'],
    limitations: {
      statement: 'Compares one recorded temperature with a limit. It is not decision support and not an alert.',
      items: [
        'The limit ships disabled. No limit value is given or suggested by this package; a local clinician supplies and enables it.',
        'Only the latest record is read, by its effective time. Two records with the same latest time, or a missing, unknown or not collected record, give indeterminate.',
        'A record whose unit is not Cel makes the whole run refuse, so no output is given; no record is converted. The limit may be supplied in Cel or [degF] and is converted by the declared conversion. No rounding is added, so a value that equals the limit only after conversion could fall on either side.',
      ],
    },
    interpretation: {
      meaning: 'Only when a local clinician has enabled the limit, whether the latest recorded temperature is below the limit (below-limit) or at or above it (at-or-above-limit). Equal to the limit is at-or-above. Without a supplied limit the answer is parameter-not-enabled. A missing, unknown, not collected, not applicable, tied or unreadable record gives indeterminate, never below.',
      prohibited: [
        'Do not read either label as normal, abnormal, fever or a diagnosis.',
        'Do not use any output as a recommendation, alert or order.',
      ],
    },
    provenance: { origin: 'Synthetic demonstration for the ecosystem prototype (row 5.1b).', basis: 'None. No clinical source and no clinical review (ED-2 pending).' },
  },
});
