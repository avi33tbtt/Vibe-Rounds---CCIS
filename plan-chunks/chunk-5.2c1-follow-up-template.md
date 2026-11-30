# Chunk 5.2c1: template 6, recorded follow-up time position (written 2026-11-30, docs only; build after owner approval)

_Phase 5. Follows 5.2c0 (element `core.follow-up`) and 5.2a (`ccis-template-gap.js`) in form. One pure generator, one analytic, one fixture file, one test. No schema, validator, binder or executor change unless a stop rule fires._

**Core rules:** attach `01-core.md` too. The analytic says only where the **recorded** follow-up time sits against the evaluation time. It carries **no interval, no parameter, no number, no schedule rule** and no clinical meaning of "due". Labels never use "due", "overdue", "missed" or "late". Unknown is never "reached" or "not reached".

**Read only (5 files, ranges only):** `ccis-template-gap.js` lines 1-60 (form to copy; do not edit; drop the parameter and the `time-diff`); `ccis/examples/ecosystem/core.follow-up.element.json` (the field); `test/ccis-gap-template.test.js` lines 1-30 (checks to copy); `ccis-exec.js` lines 290-305 (instants compare with `lt`, `gt`, `ge`; confirm no edit); `ccis/fixtures/ecosystem/core-vitals-temperature-recording-gap/cases.json` first 25 lines (case shape).

## Template form (decided here)
`ccis-template-follow-up.js`, pure. `followUpTimeAnalytic(spec)` takes `{ element, field, outputId, labels, manifest, texts }` (one `datetime` field of the element) and builds the analytics artefact through the SDK. It refuses a spec carrying a numeric value, limit, default, interval or suggestion, any `parameter`, or a field the element does not declare or that is not `datetime` (S-004, as 5.2a).

## The one analytic
`core.follow-up-recorded-time-position` on `core.follow-up`, field `followUpDueTime`. One `latest` input, type `datetime`, `onMissing: indeterminate`. No parameter, no conversion. One `classification` output `followUpTimePosition`, labels `recorded-time-not-reached`, `recorded-time-reached`, state `indeterminate` only (as D-354).
- `recorded-time-reached`: the recorded time is at or before the evaluation time (`ge(evaluation-time, recorded)`; equal is reached).
- `recorded-time-not-reached`: the recorded time is after the evaluation time.
- `indeterminate`: no record, unknown, not collected, **not applicable**, tied for latest, an unreadable time, or no evaluation time. Never guessed.
- Wording: "recorded follow-up time". Interpretation forbids reading either label as overdue, missed care, a duty, a recommendation or a diagnosis, and says the time is whatever was written down. Evidence: none claimed, ED-2 pending.

## Fixture classes (`cases.json`, hand-calculated, synthetic)
`normal` (recorded time ten days after the evaluation time: not-reached; ten days before: reached), `boundary` (equal: reached; one minute after: not-reached), `missing` (absent, not-collected: indeterminate), `conflicting` (tie for latest: indeterminate), `out-of-scope` (stated not-applicable: indeterminate), `unreadable-time` (indeterminate), `no-evaluation-time` (indeterminate), `latest-by-time-not-order` (two records, record order swapped: same answer).

## Build (1 module, 1 test, 2 data files; no market change)
1. `ccis-template-follow-up.js` (about 60 lines).
2. `ccis/examples/ecosystem/core.follow-up-recorded-time-position.analytics.json`, written by the module, byte-checked.
3. `ccis/fixtures/ecosystem/core-follow-up-time-position/cases.json`.
4. `test/ccis-follow-up-template.test.js` (8 cases): file equals module output and checksum pinned; all validator layers pass; fixture classes; spec refusals; no parameter, number or forbidden word in the file; byte-identical runs in any record order.
5. Not added to `market-ecosystem/` (separate row). `CHANGELOG.md` not touched.

## Verify
New test once; then `ccis-gap-template`, `ccis-eligibility-template`, `ccis-ecosystem-core-follow-up`. At most 3 breakage checks: let equal give not-reached; let an unreadable time give reached; let not-applicable give not-reached. Restore.

## Stop rules
If `ge` between the evaluation-time reference and a datetime input is refused by the SDK builder or validator typing (binder and executor already carry instants), STOP and split a small engine row. If the label check finds a forbidden word, rename the label, do not relax the test.

## Done when
All pass. Next: 5.2d (catalogue discovery filters), chunk file first; split further.
