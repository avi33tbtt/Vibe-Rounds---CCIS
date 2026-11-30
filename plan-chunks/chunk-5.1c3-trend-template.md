# Chunk 5.1c3: template 2, trend (written 2026-11-30, docs only; build after owner approval)

_Phase 5, last step of template 2. 5.1c1 and 5.1c2 made `pick: previous` declarable and readable (A-017, A-018). This row adds one pure generator and one trend analytic made from it, in the same form as the threshold template (5.1b). No schema, validator, binder or executor change._

**Core rules:** attach `01-core.md` too. No threshold, band, tolerance or "meaningful change" ships. The output is a descriptive direction between two recorded values, never a recommendation. Unknown never becomes "unchanged".

**Read only (5 files, ranges only):** `ccis-template-threshold.js` lines 1-50 (the form to copy; do not edit); `test/ccis-threshold-template.test.js` lines 1-45 (how the module, file and fixtures are checked); `ccis/fixtures/ecosystem/core-vitals-temperature-vs-limit/cases.json` first 30 lines (case shape); `test/ccis-previous-record-bind.test.js` lines 28-40 (record helpers); `ccis-exec.js` lines 296-306 (confirm `eq`, `lt`, `gt` accept two quantities of one unit, no edit).

## Template form (decided here)
`ccis-template-trend.js`, pure. `trendAnalytic(spec)` takes `{ element, field, outputId, labels, manifest, texts }` and returns the analytics artefact through the SDK builders. It refuses a spec that carries a numeric limit, tolerance, default or suggestion (S-004, as 5.1b), and a `field` that is not a single-unit `quantity` of the element. It has no parameter and no conversion. It writes no file and reads no clock.

## The one analytic
`core.vitals-temperature-direction` on `core.vitals` field `temp` (unit `Cel`). Two inputs of the same field: `latest` (`pick: latest`) and `previous` (`pick: previous`), both `onMissing: indeterminate` as in 5.1b. One `classification` output, three labels: `rose`, `unchanged`, `fell`. `rose` when latest is greater than previous, `fell` when less, `unchanged` only when exactly equal; no rounding and no tolerance. Carries warnings, limitations and missing-data notes. Evidence: none claimed, ED-2 pending. Wording says only "compared with the previous recorded value"; the interpretation forbids reading a label as improvement, deterioration, normal or a diagnosis.

## Fixture classes (`cases.json`, 5.1b shape, hand-calculated)
`normal` (three records give latest against the middle one: rose, and fell with other values), `boundary` (equal values give `unchanged`), `missing` (one record, and no record, give `indeterminate`; never `unchanged`), `conflicting` (tie for latest, and tie for second place, give `indeterminate`), `out-of-scope` (element not applied gives `not-applicable`), `unit-refusal` (a record whose unit is not `Cel` refuses the whole run, as the threshold analytic does).

## Build (1 module, 1 test, 2 data files; no market change)
1. `ccis-template-trend.js` (about 50 lines).
2. `ccis/examples/ecosystem/core.vitals-temperature-direction.analytics.json`, written by the module and checked byte for byte (canonical JSON, checksum).
3. `ccis/fixtures/ecosystem/core-vitals-temperature-direction/cases.json`.
4. `test/ccis-trend-template.test.js` (8 cases): module output equals the file; `validateArtefact` passes all layers; the six classes by hand-calculated expectation (several per test); a numeric tolerance in the spec is refused; a non-`quantity` field is refused; no parameter exists; two runs are byte-identical, and the same with the records listed in another order.
5. `CHANGELOG.md` only if a requirement text changes (none expected). Do **not** add the analytic to `market-ecosystem/` (a separate row).

## Verify
New test file once; then `ccis-threshold-template`, `ccis-previous-record-bind` and `ccis-ecosystem-*` tests once. At most 3 breakage checks: make `unchanged` a tolerance band; swap `rose` and `fell`; treat one record as `unchanged`. Restore.

## Stop rules
If the executor cannot compare two inputs of one field, or an existing test counts files in `ccis/examples/ecosystem/` and fails, STOP and split. Do not touch a shipped package. No page or CLI change.

## Done when
All pass. Next: 5.1d (score template), which needs the clinician owner first (docs-only decision, REQ-008).
