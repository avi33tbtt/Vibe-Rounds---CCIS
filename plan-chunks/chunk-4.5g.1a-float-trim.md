# Chunk 4.5g.1a: trim float noise in the results display (display only)

_Phase 4, second demo. Needs: 3.9a (done), 4.5g.1 (done, finding F-13 / D-313). No schema change._

**Core rules:** attach `01-core.md` too.

**Read only:** `ccis-app-results.js` lines 1-6 and 24-33 (header comment and `displayOf`), `test/ccis-app-results.test.js` lines 1-31 (helpers, style). Do not read other files.

## What this row is for

The results view prints a computed number as the float it is. In `normal-02-converted` the glucose result shows `90.07999999999998 mg/dL`; the hand-calculated fixture says `90.08`. Nothing stored is wrong: the run record keeps the executor's number. Only the text the model builds for the screen is noisy. This row trims that noise in the display string and nothing else.

## Build (0 new modules, 1 edit, 1 new test file)

**Edit `ccis-app-results.js`, function `displayOf`, kind `value` only.** When `v.amount` is a finite JavaScript number, show `Number(v.amount.toPrecision(12))` through the existing `text()` helper; the unit rule is unchanged ("1" or empty unit shows the amount alone). Every other case is unchanged: a string amount, a missing or null amount ("No value."), classification, table, unknown kind. About 3 lines.

Rules for the edit:
- Display string only. The record, the trace, the export and the run checksum are untouched. The model still never copies `recordIds`, the snapshot or the context.
- 12 significant digits is a display setting, not a clinical rounding: it removes binary float residue and changes no value a person could read from a measurement. It is not a configurable parameter and no threshold is involved.
- No unit conversion, no fixed decimal places, no padding (`90` stays `90`, `1.5` stays `1.5`).
- `NaN` and infinities are not numbers the executor emits; they stay on the old path (`text(...)`), never shown as a clean value.
- Table cells are NOT trimmed in this row. If a fixture table shows float noise, add a new row; do not widen this one.
- Update the header comment line "Values are shown as the record holds them: no rounding" to say "no rounding except a 12-significant-digit trim of float noise in the displayed number".

## Test (new file `test/ccis-app-results-trim.test.js`, 4 cases; the existing results test already has 8)

1. `90.07999999999998` with unit `mg/dL` shows `90.08 mg/dL`.
2. `0.1 + 0.2` shows `0.3`; `90`, `1.5` and `0` show `90`, `1.5` and `0` (zero stays a shown value, never "No value.").
3. A string amount `"90.07999999999998"` is shown unchanged; a null amount still shows "No value."
4. The input record is not changed (deep-equal to a copy taken before) and the record's stored amount is still `90.07999999999998`.

Hand-calculated expected strings are written in the test, not computed by the code under test.

## Verify

`node --test test/ccis-app-results-trim.test.js` once. Then the existing `ccis-app-results.test.js` once (the edit must not break it). Breakage checks (at most 2): (a) remove the trim, case 1 fails; (b) apply it to string amounts, case 3 fails. Restore after each. `index.html` is rebuilt (`node scripts/build-app.js`) because the results model is in the bundle; then `--check` passes.

## Stop rules

- If `ccis-app-results.test.js` pins a float-noise string, stop and name the line; do not edit it silently.
- If the dmckd wire test (4.5g.1) skips its exact-text check for `normal-02-converted` and you want it re-enabled, that is a separate small row, not part of this one.

## Done when

The model shows `90.08 mg/dL` for the fixture's amount, the stored record is unchanged, the new test passes, `index.html --check` matches. Next: 4.6 (will split, rule 12).
