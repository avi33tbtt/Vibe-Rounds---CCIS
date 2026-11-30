# Chunk 4.5g.0: second demo 7b: a pathway for the diabetes and CKD market (written 2026-11-30, docs only; build after owner approval)

_Phase 4. Needs 4.5g (done). Found while writing 4.5g.1 (D-307): the page runs through a pathway (`ccis-app-run.js` line 45 refuses without a pathway key) and `market-diabetes-ckd/` holds none (two elements, four analytics). Without this row the page cannot run the second demo._

**Core rules:** attach `01-core.md` too.

**Read only (4 files):** `ccis/examples/snake/snake-documentation.pathway.json` (whole, model); `ccis/examples/diabetes-ckd/diabetes-ckd.sample-gap.analytics.0.1.3.json` lines 1-30 (manifest and references only); `scripts/market-build.js` (`SETS` table, `diabetes-ckd` entry); `test/ccis-market-diabetes-ckd.test.js` lines 1-30.

## What this row is for
A minimal, data-only pathway `diabetes-ckd.documentation-path` 0.1.0: documentation stages only, no decision nodes (the snake pathway shows the shape: `manifest`, `scope`, `intendedUse`, `exclusions`, `elements`, `stages`). It lists both elements and the analytics `diabetes-ckd.sample-gap` at its newest version. Wording stays descriptive: it names what can be recorded and when, never a threshold, target, band, dose or drug (D-273). Clinician owner: Avinash (D-306); his review is not recorded, so the status stays `draft`.

## Build (0 new modules, 1 test, 1 script edit, 1 example, regenerated folder)
1. New `ccis/examples/diabetes-ckd/diabetes-ckd.documentation.pathway.json`. Stages (information kind, `needs` use the element field keys from `docs/USE-CASE-DIABETES-CKD.md` sections 2 and 2b): `diabetes-context`, `kidney-context`, `paired-timing`. At least 1 stage, 1 element, as the schema requires.
2. `scripts/market-build.js`: add the pathway to the `diabetes-ckd` set's `ORDER` after the analytics. The `snake` output stays byte-identical.
3. `node scripts/market-build.js --set diabetes-ckd`; commit the regenerated `market-diabetes-ckd/` (now 7 entries).
4. `docs/USE-CASE-DIABETES-CKD.md` section 2g: one line, the pathway.

## Test: `test/ccis-market-diabetes-ckd-pathway.test.js` (at most 6 cases)
1. The example validates (no error rows from the validator) and its references match the index.
2. The set now lists 7 entries, one pathway, status `draft`, outcome `passed`.
3. The committed folder equals a fresh build; the snake market is unchanged.
4. `loadMarket` accepts the folder; the pathway pins resolve.
5. `compatibilityFor` on the failure-01 fixture (kidney context missing) names the kidney stage as needing data, never as compatible.
6. No threshold, dose or drug word in the file (reuse the 4.5a word screen if one exists, else a short list).

**Done when:** the new test, `test/ccis-market-diabetes-ckd.test.js` (its entry count of 6 becomes 7: a one-number edit, say so) and `test/ccis-market.test.js` pass. Two breakages each seen failing, then restored: (a) drop an element reference; (b) drop the pathway from `ORDER`.

**Size guard:** 1 example, 1 script edit (about 3 lines), 1 test, regenerated files. If the validator refuses a pathway with no nodes, STOP and report; do not invent nodes.
