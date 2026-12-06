# Chunk 5.6a: aggregation with small-cell masking (written 2026-12-06, docs only; build after 5.5b is DONE)

_Phase 5. First half of row 5.6 (aggregation and masking); provenance is 5.6b. Pure module, one test. No page._

**Core rules:** attach `01-core.md`. Pure. Aggregates only; no subject key or id in any output. **The default threshold 5 is a placeholder the clinical owner (Avinash) must confirm** (D-393); it is a parameter, shipped as the default, never read from a model.

**Read only (2 files):** the manifest shape in `ccis-cohort.js` (`cohortManifest`); `docs/LIMITATIONS.md` last 10 lines (format for a new LIM line).

## Rules
1. `maskCounts({ manifest, threshold = 5 })` returns the manifest counts with every cell `n` where `0 < n < threshold` replaced by `{ masked: true }` (no number, no range). A zero stays `0`. A cell at or above the threshold stays a number.
2. **Complementary suppression:** if exactly one cell of a group (states of one criterion, or the three eligibility states) is masked and the group total is shown, also mask the next smallest cell, so the masked value cannot be recovered by subtraction. When the total is not shown, do not.
3. `total` is masked if it is below the threshold. A threshold below 2 or not an integer is refused (`CM-001`).
4. Output carries `masking: { threshold, applied: true }` always, so a reader sees masking was on. Counts never turn into rates in this row.
5. Same input gives byte-identical output.

## Build (1 module about 50 lines, 1 test, 1 LIM line)
New `ccis-cohort-mask.js` (pure, imports nothing). Test `test/ccis-cohort-mask.test.js` (8 cases): cell 3 masked, 5 shown, 0 shown; complementary suppression on a 2-cell group; no recovery by subtraction in the 30-patient fixture; total below threshold masked; threshold 1 and 2.5 refused; the output has no `S-0`; masking flag always present; identical runs. Add a LIM line: masking is a prototype rule, not a privacy guarantee.

## Verify
New test once. At most 3 breakage checks: use `<=` instead of `<`; skip complementary suppression; drop the flag. Restore.

## Stop rules
No differencing across several queries (that is the access model, row 5.7, BLOCKED). No rates, medians or percentiles. No page change.

## Done when
All pass. Next: 5.6b chunk file (provenance).
