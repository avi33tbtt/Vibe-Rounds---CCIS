# Chunk 5.1a2: quantity parameter kind, run side (written 2026-11-30, docs only; build after owner approval)

_Phase 5, second step of templates 1 to 3. 5.1a1 made `quantity` declarable (A-014). This row lets a run **read a supplied value**. Behaviour of the binder and the runner only: no schema, SDK or validator change, no package uses the kind yet, no value is shipped._

**Core rules:** attach `01-core.md` too. A parameter not supplied stays disabled and the output says `parameter-not-enabled`; unknown never becomes a number.

**Read only (5 files, ranges only):** `ccis-bind.js` lines 160-205 (`toBase`, `readSupplied`; refusal B-008); `ccis-run.js` lines 148-168 (parameter entries for the record, refusal R-005); `ccis-exec.js` lines 244-247 and 293-296 (a `number` value needs a unit; unlike units give X-010); `test/ccis-parameter-quantity.test.js` lines 1-30 (the 5.1a1 scaffold analytic: temperature minus a `tempOffset` parameter); `test/ccis-bind-numbers.test.js` first 40 lines (how a bind test is set up).

## What this row is for
Make a supplied `quantity` value usable and refused when wrong, so row 5.1b can build a threshold template on top of it.

## Rules (decided here, D-330)
1. Supplied form is `{ value: { amount, unit } }`, as for `duration`. `amount` must be a finite number; `unit` must be in the parameter's `units`.
2. `allowedRange` is stated in the **first listed unit**. A value in another listed unit is converted with a declared linear conversion into the first unit and then range-checked; with no such declared conversion it is refused. The bound value keeps the unit it was supplied in.
3. Range ends are inclusive. Outside it, a string, `NaN`, a missing `unit`, an unlisted unit: B-008. `enabled` stays false when nothing is supplied.
4. The record entry holds `value`, `units` and `suppliedBy`, as for `duration`.

## Build (0 new modules, 1 test, 2 small edits)
1. `ccis-bind.js` `readSupplied`: one `quantity` branch (rules 1 to 3). Reuse the `toBase` idea with the first listed unit as the base; do not change `duration`.
2. `ccis-run.js`: the `quantity` case beside `duration` (rule 4).
3. `CHANGELOG.md`: entry **A-015** (behaviour of the binder and runner only, as A-013; no requirement text edited). Rebuild `index.html` (`node scripts/build-app.js`); stop if it grows by over 20 KB.
4. New `test/ccis-quantity-parameter-run.test.js` (8 cases): not supplied gives `parameter-not-enabled`; supplied in range runs, hand-calculated (37 minus 2 gives 35 Cel); both range ends accepted; just outside refused; unlisted unit refused; non-number and `NaN` refused; a second listed unit with a declared conversion is accepted and one without is refused; the run record entry carries value, units and suppliedBy.

## Verify
New test file once; then `ccis-bind*.test.js` and `ccis-run*.test.js` once. At most 3 breakage checks: drop the range check; accept an unlisted unit; skip the disabled branch. Restore. `build-app --check` matches.

## Stop rules
If the executor refuses a bound `quantity` parameter, or a third module needs an edit, STOP and split. Do not add a page or CLI field for typing a value (separate row, not planned).

## Done when
All pass. Next: 5.1b (template form and the threshold template), chunk file to be written.
