# Chunk 5.2a: template 4, monitoring gap (written 2026-11-30, docs only; build after owner approval)

_Phase 5. 5.2 was split (rule 6): 5.2a template 4 (this row), 5.2b template 5 (eligibility), 5.2c template 6 (follow-up due), 5.2d catalogue discovery filters, 5.2e status labels, validation record and deprecation. This row adds one pure generator and one analytic, in the form of 5.1b and 5.1c3. No schema, validator, binder or executor change._

**Core rules:** attach `01-core.md` too. No gap length, interval or "overdue" cut-off ships. The gap is a `duration` parameter supplied by a local clinician and arrives **disabled** and unset. The output is descriptive, never a recommendation or an alert. Unknown never becomes "gap exceeded" or "within gap".

**Read only (5 files, ranges only):** `ccis-template-threshold.js` lines 1-86 (form and parameter, do not edit); `test/ccis-threshold-template.test.js` lines 1-45 (checks); `ccis/fixtures/ecosystem/core-vitals-temperature-vs-limit/cases.json` first 30 lines (case shape); `ccis-exec.js` lines 315-345 (confirm `time-diff`, `evaluation-time`, `record-time` and a `duration` parameter compare; no edit); `ccis-sdk-analytics.js` lines 40-46 (duration parameter rule).

## Template form (decided here)
`ccis-template-gap.js`, pure. `gapAnalytic(spec)` takes `{ element, field, outputId, labels, manifest, texts }` and returns the analytics artefact through the SDK builders. It refuses a spec carrying a numeric gap, default, range value or suggestion (S-004, as 5.1b). It writes no file and reads no clock: evaluation time is an input to the run.

## The one analytic
`core.vitals-temperature-recording-gap` on `core.vitals` field `temp`. One input `latest` (`pick: latest`, `onMissing: indeterminate`). One `duration` parameter `maxGap`, disabled, `allowedRange` stated, no value shipped. One `classification` output, labels `within-gap`, `gap-exceeded`. Value: `time-diff(evaluation-time, record-time of latest)` compared with `maxGap`. `gap-exceeded` only when strictly greater; equal gives `within-gap`. No record at all is **not** `gap-exceeded`: it is `indeterminate` (unknown is not a long gap). Parameter disabled gives `parameter-not-enabled`. Wording says only "time since the latest recorded value"; interpretation forbids reading a label as overdue, missed care, or a diagnosis. Evidence: none claimed, ED-2 pending.

## Fixture classes (`cases.json`, 5.1b shape, hand-calculated, values given by the test, never shipped)
`normal` (recent record within the gap; old record beyond it), `boundary` (exactly equal gives `within-gap`), `missing` (no record, unreadable time give `indeterminate`), `conflicting` (tie for latest gives `indeterminate`), `out-of-scope` (stated `not-applicable` gives `indeterminate`, as D-344), `disabled` (`parameter-not-enabled`), `unit-refusal` (parameter in a non-time unit refuses the run).

## Build (1 module, 1 test, 2 data files; no market change)
1. `ccis-template-gap.js` (about 60 lines).
2. `ccis/examples/ecosystem/core.vitals-temperature-recording-gap.analytics.json`, written by the module and checked byte for byte.
3. `ccis/fixtures/ecosystem/core-vitals-temperature-recording-gap/cases.json`.
4. `test/ccis-gap-template.test.js` (8 cases): module output equals file; `validateArtefact` passes all layers; the classes by hand-calculated expectation (several per test); a numeric gap in the spec is refused; the parameter ships disabled with no value; two runs byte-identical, also with records in another order.
5. Do **not** add the analytic to `market-ecosystem/` (a separate row). `CHANGELOG.md` only if a requirement text changes (none expected).

## Verify
New test file once; then `ccis-threshold-template`, `ccis-trend-template` and `ccis-ecosystem-*` tests once. At most 3 breakage checks: make equal gap `gap-exceeded`; treat no record as `gap-exceeded`; ignore disabled state. Restore.

## Stop rules
If `time-diff` cannot compare to a `duration` parameter, or an existing test counts files in `ccis/examples/ecosystem/` and fails, STOP and split. Do not touch a shipped package. No page or CLI change. Medication-safety and staging stay BLOCKED (no clinician rules).

## Done when
All pass. Next: 5.2b (template 5, eligibility), chunk file first.
