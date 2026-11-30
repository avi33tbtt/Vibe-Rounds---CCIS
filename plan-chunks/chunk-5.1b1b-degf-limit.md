# Chunk 5.1b1b: the `[degF]` limit and the unit-conversion fixture class (written 2026-11-30, docs only; build after owner approval)

_Phase 5. 5.1b1a made a linear conversion apply `offset` (A-016). This row uses it: the threshold template can declare a conversion, and the temperature analytic accepts its limit in `[degF]` as well as `Cel`. No engine, schema or SDK change._

**Core rules:** attach `01-core.md` too. No limit value ships. A reading is only ever in `Cel`: no reading is converted (an input in another unit still refuses B-004). The conversion numbers are a unit definition, not a clinical value.

**Read only (5 files, ranges only):** `ccis-template-threshold.js` lines 1-45 (the form and its refusals); `ccis-sdk-analytics.js` lines 50-58 (`conversion` builder); `test/ccis-threshold-template.test.js` lines 1-60 (what changes); `ccis/fixtures/ecosystem/core-vitals-temperature-vs-limit/cases.json` last 12 lines (`undeclaredUnit`, `suppliedRefusals`); `ccis/examples/ecosystem/core.vitals-temperature-vs-limit.analytics.json` limitations block.

## Design (decided here, D-336)
1. **Spec:** `thresholdAnalytic` takes an optional `conversion` `{ id, version, from, to, factor, offset }`, built with the SDK `conversion` (kind `linear`). Refused (S-004): `limit.units[0]` not equal to the field's one unit; `conversion.to` not `limit.units[0]`; `conversion.from` not another unit of `limit.units`; a listed second unit with no conversion; a conversion with no second unit.
2. **Tree:** with a conversion, the compare is `ge(input, convert(parameter, conversion))`. `convert` returns a value already in the target unit unchanged, so a limit supplied in `Cel` is not altered. Without a conversion the tree is exactly today's.
3. **Analytic:** `limit.units` is `["Cel", "[degF]"]`; conversion `degf-to-cel`, version `0.1.0`, `from "[degF]"`, `to "Cel"`, factor `0.5555555555555556`, offset `-17.77777777777778` (the nearest doubles of 5/9 and -160/9, from (F - 32) x 5/9). `allowedRange` stays 0 to 100 in `Cel`. Hand-checked in doubles: 86 degF is exactly 30, 32 is exactly 0, 212 is exactly 100. The package stays draft 0.1.0 (never published, not in any market; regenerate in place; owner to confirm).
4. **Text:** the third limitation becomes: a reading not in Cel refuses the whole run; the limit may be supplied in Cel or [degF] and is converted by the declared conversion; no rounding is added, so a value that equals the limit only after conversion could fall either side (the fixtures use values that are exact).

## Fixtures (class `unit-conversion`, same file; limit values test-only)
`degf-limit-above` (35 Cel, limit 86 degF: `at-or-above-limit`); `degf-limit-equal` (30 Cel, 86 degF: `at-or-above-limit`); `degf-limit-just-below` (29.9 Cel, 86 degF: `below-limit`); `degf-range-low-end` (0 Cel, 32 degF: accepted, `at-or-above-limit`); `degf-range-high-end` (99.9 Cel, 212 degF: accepted, `below-limit`). `suppliedRefusals`: 213 degF (100.555..., B-008); 31.9 degF (-0.0555..., B-008); unit `K` (B-008). The old `limit-unlisted-unit` case used `[degF]` and is replaced by `K`.

## Build (1 module edit, 1 test edit, 2 data files regenerated or extended)
1. `ccis-template-threshold.js` (design 1, 2) and `temperatureVsLimitSpec` (design 3, 4).
2. Regenerate the analytic file from the module (as in 5.1b). Extend `cases.json`.
3. `test/ccis-threshold-template.test.js`: stay at 8 cases. New pinned checksum; case 4 (conversions now exist, no number in the tree; the only numbers are in `conversions`); case 5 or 6 add the class (six classes now); case 7 adds the spec refusals of design 1 and the new refusals.

## Verify
`ccis-threshold-template.test.js` once; then `ccis-conversion-offset.test.js`, `ccis-quantity-parameter-run.test.js`, `ccis-sdk-analytics*.test.js`, `ccis-ecosystem-*.test.js` once. At most 3 breakage checks: drop the `convert` from the tree; drop the offset in the file; accept a conversion whose `to` is not the first unit. Restore.

## Stop rules
If the validator gives an error (not a warning) for the `[degF]` unit or the conversion, or an engine result differs from the hand-worked 30, 0 and 100, STOP and split. Do not touch the market, the engine or CHANGELOG.

## Done when
All pass. Next: 5.1c (trend), which needs a series input first (rows 5.1c1 to 5.1c3).
