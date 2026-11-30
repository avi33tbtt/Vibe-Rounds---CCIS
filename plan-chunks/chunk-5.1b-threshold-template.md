# Chunk 5.1b: template form and template 1, threshold (written 2026-11-30, docs only; build after owner approval)

_Phase 5, third step of templates 1 to 3. 5.1a1 and 5.1a2 made a `quantity` parameter declarable and readable at run time (A-014, A-015). This row adds one pure generator (the "template form") and one threshold analytic made from it. No schema, validator or executor change._

**Core rules:** attach `01-core.md` too. No value, default or suggestion ships. The limit arrives disabled and the output says `parameter-not-enabled`. Unknown never becomes "below". The output is descriptive, never a recommendation.

**Read only (5 files, ranges only):** `ccis-sdk-analytics.js` lines 31-70 (`parameter`, `conversion`, `op`, `input`, `param`, `conv`); `ccis-sdk-analytics.js` lines 100-135 (`outputs`, closing members); `ccis/examples/ecosystem/dm.glycaemic-monitoring-gap.analytics.json` (a finished analytic with disabled parameters; read the shape only); `ccis/fixtures/ecosystem/dm-glycaemic-monitoring-gap/cases.json` first 30 lines (case shape); `test/ccis-sample-gap-analytic.test.js` lines 1-40 (how an example is checked: SDK route against file, `validateArtefact`).

## What this row is for
Show that a threshold analytic is data made by a small, closed generator, so later templates (5.1c, 5.1d) follow the same form.

## Template form (decided here, D-332)
`ccis-template-threshold.js`, pure. `thresholdAnalytic(spec)` takes `{ id, name, element, elementRange, field, units, limit: { id, label, units, allowedRange }, conversions, texts }` and returns the analytics artefact object through the SDK builders. It refuses a spec that carries a numeric limit, default or suggestion (S-xxx as the SDK already does), and a `field` that is not a `quantity` of the named element. It writes no file and reads no clock.

## The one analytic
`core.vitals-temperature-vs-limit` on `core.vitals` field `temp` (the only `quantity` field in the ecosystem elements, unit `Cel`). One input (`pick: latest`, `onMissing: needs-data`), one `quantity` parameter `limit`, units `Cel` and `[degF]`, with one declared linear conversion `[degF]` to `Cel` (5.1a2 rule 2). One `classification` output with two labels: `below-limit`, `at-or-above-limit` (`ge`; the limit end is inclusive). Carries warnings, limitations and missing-data notes. Evidence: none claimed, ED-2 pending, as in the gap analytics. No clinical name for the result: it says only "compared with a locally supplied limit".
**Owner to confirm:** `allowedRange` is a plausibility bound for entry, not a clinical band. Proposal: min 0, max 100 in `Cel`. Say if you want other numbers.

## Fixture classes (`cases.json`, same shape as the gap fixtures; limit values are test-only and marked so)
`normal` (value clearly below, and clearly above), `boundary` (equal to the limit gives `at-or-above-limit`), `missing` (no `temp` gives `needs-data`; limit not supplied gives `parameter-not-enabled` even with a value), `conflicting` (two records at the same effective time with different values give `conflict`, if the executor already does this for `pick: latest`; otherwise drop the case and say so), `out-of-scope` (element not applied to the case gives `not-applicable`), `unit-conversion` (limit supplied in `[degF]` against a `Cel` reading, hand-calculated).

## Build (1 module, 1 test, 2 data files; no market change)
1. `ccis-template-threshold.js`.
2. `ccis/examples/ecosystem/core.vitals-temperature-vs-limit.analytics.json`, written by the module and checked byte for byte (canonical JSON, checksum).
3. `ccis/fixtures/ecosystem/core-vitals-temperature-vs-limit/cases.json`.
4. `test/ccis-threshold-template.test.js` (8 cases): module output equals the file; `validateArtefact` passes all eight layers; the six classes by hand-calculated expectation (several per test); a numeric limit in the spec is refused; a non-`quantity` field is refused; no parameter has a value or `enabledByDefault: true`; the run is byte-identical twice.
5. `CHANGELOG.md` only if a requirement text changes (none expected). Do **not** add the analytic to `market-ecosystem/` or its index (a separate row, so the signed Marketplace is untouched).

## Verify
New test file once; then `ccis-sdk-analytics*.test.js` and `ccis-ecosystem-*.test.js` once. At most 3 breakage checks: make the limit inclusive-exclusive; ship a limit value; skip the conversion. Restore.

## Stop rules
If the executor refuses `convert` on a supplied parameter, or an existing test counts files in `ccis/examples/ecosystem/` and fails, STOP and split. Do not touch a shipped package. No page or CLI field for typing a value.

## Done when
All pass. Next: 5.1c (trend), which needs a series input first (own rows 5.1c1 to 5.1c3).
