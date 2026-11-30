// CCIS TEMPLATE 5, row 5.2b: the documentation-eligibility form. Prototype. Synthetic data only. Not for clinical use.
//
// Pure. `eligibilityAnalytic(spec)` builds an analytics artefact through the SDK: whether the facts a package needs are documented for
// this case. It is STRUCTURAL: no clinical criterion, no diagnosis rule, no age or value cut-off, no parameter. `not-eligible` comes only
// from a field stated `not-applicable`, and only when no field is unknown; unknown is never `not-eligible`. It writes no file, reads no clock.
// A numeric value, limit, default, band, suggestion or parameter in the spec is refused (CCIS-REQ-029); so is a field the element does not declare.
import { SdkError } from './ccis-sdk.js';
import { analytics, analyticsInput, contextEntry, op, input, lit } from './ccis-sdk-analytics.js';

const refuse = (path) => { throw new SdkError('S-004', path); };
const NO_VALUE = ['value', 'limit', 'threshold', 'band', 'default', 'suggested', 'suggestion', 'amount', 'parameter', 'parameters'];

export function eligibilityAnalytic(spec) {
  const { element, fields, outputId, labels, manifest, texts } = spec;
  const el = element.manifest;
  for (const k of NO_VALUE) if (k in spec) refuse(k);
  if (!Array.isArray(fields) || fields.length < 2 || fields.length > 4 || new Set(fields).size !== fields.length) refuse('fields');
  const declared = fields.map((key) => (element.fields ?? []).find((x) => x.key === key));
  // A single-unit numeric field: `quantity` or `integer`, as the completeness analytics read the same element (D-353).
  for (const f of declared) if (!f || !['quantity', 'integer'].includes(f.type) || !Array.isArray(f.units) || f.units.length !== 1) refuse('fields');
  const [eligible, notEligible] = labels;
  const st = (k) => op('state-of', input(k));
  const na = (k) => op('eq', st(k), lit('not-applicable'));
  const documented = fields.map((k) => op('or', op('is-present', input(k)), na(k)));
  return analytics({
    manifest: { ...manifest, publisher: { name: 'Synthetic test publisher' }, references: [{ id: el.id, type: 'contextual-element', version: el.version }], standard: { version: '0.2.0' }, status: 'draft', type: 'analytics-package' },
    question: texts.question,
    population: texts.population,
    intendedUsers: texts.intendedUsers,
    limitations: texts.limitations,
    context: [contextEntry({ ref: { id: el.id, range: `^${el.version}`, type: 'contextual-element' }, fields: [...fields] })],
    inputs: declared.map((f) => analyticsInput({ key: f.key, element: el.id, field: f.key, type: f.type, units: f.units, onMissing: 'indeterminate', pick: 'latest' })),
    parameters: [],
    conversions: [],
    operatorSet: { name: 'ccis-core-ops', version: '0.2.0' },
    computation: [{
      output: outputId,
      // Every field is either recorded or stated not-applicable, else indeterminate (unknown outranks). Then one stated not-applicable gives not-eligible.
      expr: op('if', op('and', ...documented), op('if', op('or', ...fields.map(na)), lit(notEligible), lit(eligible)), lit('indeterminate')),
    }],
    outputs: [{ id: outputId, kind: 'classification', labels: [eligible, notEligible], states: ['indeterminate'], carries: ['warnings', 'limitations', 'missingDataNotes'] }],
    interpretation: texts.interpretation,
    executionProfile: { maxSteps: 1000, maxDepth: 24, maxOutputBytes: 65536 },
    evidence: { statement: 'No evidence is claimed. None has been reviewed.', sources: [] },
    provenance: texts.provenance,
  });
}

// The one analytic this row ships: are the four vital signs documented for this case. Structural only; descriptive.
export const vitalsEligibilitySpec = (element) => ({
  element,
  fields: ['temp', 'hr', 'rr', 'spo2'],
  outputId: 'vitalsEligibility',
  labels: ['eligible', 'not-eligible'],
  manifest: { id: 'core.vitals-documentation-eligibility', name: 'Vital signs: are temperature, heart rate, respiratory rate and oxygen saturation documented for this case', version: '0.1.0' },
  texts: {
    question: 'For this case, are temperature, heart rate, respiratory rate and oxygen saturation each documented, or is one stated as not applicable?',
    population: 'Any case with the vital signs element applied. Narrowing is for the local clinician to declare.',
    intendedUsers: ['Local reviewers of care processes'],
    limitations: {
      statement: 'Describes whether four facts are documented for this case. It is a structural check, not a clinical criterion, not decision support and not an alert.',
      items: [
        'No clinical inclusion or exclusion criterion, age or value cut-off is part of this package. A local clinician may add one later as a disabled parameter; none is given or suggested here.',
        'Only the latest record of each field is read, by its effective time. A missing, unknown, not collected, tied or unreadable record gives indeterminate: unknown is never read as not-eligible.',
        'Not-eligible arises only when a field is stated not applicable and no other field is unknown. A record whose unit is not the declared unit makes the whole run refuse, so no output is given; no record is converted.',
      ],
    },
    interpretation: {
      meaning: 'Eligible: all four fields have a readable recorded value for this case. Not-eligible: at least one field is stated not applicable (the case is declared out of scope for that measurement) and no field is unknown. Indeterminate: any field is missing, unknown, not collected, tied for latest or unreadable and none is stated not applicable, or one is stated not applicable and another is unknown; unknown outranks and is never guessed. Documented for this case means recorded or stated, nothing more.',
      prohibited: [
        'Do not read not-eligible as a clinical exclusion, a contraindication or a reason to withhold care.',
        'Do not read eligible as suitable for any use, normal, or a statement that the recorded values are acceptable.',
        'Do not use any output as a recommendation, alert or order.',
      ],
    },
    provenance: { origin: 'Synthetic demonstration for the prototype (row 5.2b).', basis: 'None. No clinical source and no clinical review (ED-2 pending).' },
  },
});
