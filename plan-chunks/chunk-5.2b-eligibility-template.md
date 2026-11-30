# Chunk 5.2b: template 5, eligibility (written 2026-11-30, docs only; build after owner approval)

_Phase 5. Follows 5.2a (template 4, `ccis-template-gap.js`) in form. One pure generator, one analytic, one fixture file, one test. No schema, validator, binder or executor change unless a stop rule fires._

**Core rules:** attach `01-core.md` too. Eligibility here is **structural**: it asks whether the facts a package needs are documented for this case. It carries **no clinical criterion**, no diagnosis rule, no age or value cut-off. Clinical inclusion criteria are for a named clinician (D-306) and arrive later as a disabled parameter, never from this row. Unknown is never "not eligible".

**Read only (5 files, ranges only):** `ccis-template-gap.js` (form to copy; do not edit); `ccis-template-trend.js` lines 1-60 (two-input shape, `state-of` use); `test/ccis-gap-template.test.js` lines 1-30 (checks to copy); `ccis-exec.js` lines 345-400 (three-valued `and`, `or`, `state-of`; confirm no edit needed); `ccis/fixtures/ecosystem/core-vitals-temperature-recording-gap/cases.json` first 25 lines (case shape).

## Template form (decided here)
`ccis-template-eligibility.js`, pure. `eligibilityAnalytic(spec)` takes `{ element, fields, outputId, labels, manifest, texts }` (2 to 4 fields, each a single-unit `quantity` field of the element) and builds the analytics artefact through the SDK. It refuses a spec carrying a numeric value, limit, default, band or suggestion, a `parameter`, or a field the element does not declare (S-004, as 5.2a).

## The one analytic
`core.vitals-documentation-eligibility` on `core.vitals`, fields `temp`, `hr`, `rr`, `spo2` (the four the vitals-completeness analytic already reads; confirm in the element, else stop). One `latest` input per field, `onMissing: indeterminate`. One `classification` output `vitalsEligibility`, labels `eligible`, `not-eligible`, states `indeterminate`, `conflict`. No parameter, no conversion.
- `eligible`: every field has a readable recorded value.
- `not-eligible`: **only** when at least one field is stated `not-applicable` (the case is declared out of scope for that measurement) and no field is unknown. A stated `not-applicable` is the only route to `not-eligible`.
- `indeterminate`: any field missing, unknown, not collected, tied for latest or unreadable, and none stated `not-applicable`. If one field is `not-applicable` and another is unknown, the answer is `indeterminate` (unknown outranks, never guessed).
- Wording: "documented for this case". Interpretation forbids reading `not-eligible` as a clinical exclusion, `eligible` as suitable for any use, or either as a recommendation. Evidence: none claimed, ED-2 pending.

## Fixture classes (`cases.json`, hand-calculated, test values never shipped)
`normal` (all four recorded: eligible), `missing` (one absent, one not-collected, none recorded: indeterminate), `conflicting` (tie for latest on one field: indeterminate), `out-of-scope` (one `not-applicable` and rest recorded: not-eligible; one `not-applicable` plus one absent: indeterminate), `boundary` (a single recorded field among four: indeterminate, never eligible), `unit-refusal` (a record in a unit the element does not declare refuses the run).

## Build (1 module, 1 test, 2 data files; no market change)
1. `ccis-template-eligibility.js` (about 70 lines).
2. `ccis/examples/ecosystem/core.vitals-documentation-eligibility.analytics.json`, written by the module, byte-checked.
3. `ccis/fixtures/ecosystem/core-vitals-documentation-eligibility/cases.json`.
4. `test/ccis-eligibility-template.test.js` (8 cases): file equals module output and checksum pinned; all validator layers pass; the fixture classes; spec refusals; no parameter present; byte-identical runs in any record order.
5. Not added to `market-ecosystem/` (separate row). `CHANGELOG.md` only if a requirement text changes (none expected).

## Verify
New test once; then `ccis-gap-template`, `ccis-threshold-template`, `ccis-trend-template`, `ccis-ecosystem-*`. At most 3 breakage checks: let an unknown field give `not-eligible`; let `not-applicable` plus unknown give `not-eligible`; let one recorded field give `eligible`. Restore.

## Stop rules
If the executor cannot express "any field stated not-applicable" (needs `state-of` on an input in this state), STOP and split off an engine row. If the four fields are not all single-unit quantities, use the ones that are and say so. Cohort eligibility (population level) is row 5.5, not this row. Medication-safety and staging stay BLOCKED.

## Done when
All pass. Next: 5.2c (template 6, follow-up due), chunk file first.
