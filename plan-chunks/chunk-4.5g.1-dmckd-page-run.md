# Chunk 4.5g.1: second demo 8: the page runs the diabetes and CKD demo (written 2026-11-30, docs only; build after owner approval)

_Phase 4. Needs 4.5g.0 (the pathway). The existing page is generic: the folder input already loads any market folder (D-303). This row is therefore mainly a test that proves the whole page path on the second demo, with code edits only for what the test finds._

**Core rules:** attach `01-core.md` too.

**Read only (4 files):** `test/ccis-app-run-wire.test.js` lines 1-52 (jsdom helpers, how a folder and an envelope are handed to the page); `ccis/fixtures/diabetes-ckd/index.json` (names only); `ccis/fixtures/diabetes-ckd/normal/` the first `.envelope.json` and its `.expected.json`; `ccis-app-selector.js` lines 14-52 only if the test cannot choose the pathway.

## What this row is for
Prove that a user can pick `market-diabetes-ckd/`, import a diabetes and CKD fixture envelope, choose `diabetes-ckd.documentation-path`, see compatibility, run, and read results that equal the hand-calculated `.expected.json`. Also that the snake flow in the same page is unaffected.

**Precondition (D-310):** row 4.5g.0b (binder reads `string` inputs) must be DONE first. Without it every run on this demo fails B-005 and case 5 and 6 below cannot pass. Do not work around it in the page.

**Known (D-309):** the shipped fixtures list no applied pathway, so on their own they read Incompatible. The test must set `applied.pathways = [{ id: 'diabetes-ckd.documentation-path', type: 'pathway', version: '0.1.0' }]` on an in-memory copy before handing the file to the page (as `test/ccis-market-diabetes-ckd-pathway.test.js` does). Do not edit the fixtures. The market now has 7 entries.

## Build (0 new modules, 1 test, 0 to 3 small page edits)
1. New `test/ccis-app-dmckd-wire.test.js` (jsdom, scripts run, as the run-wire test). Market loaded from the committed `market-diabetes-ckd/` through the folder input seam.
2. If a case fails because the page assumes snake (a label, a fixed id, a default time), fix that line only and list each fix in the summary. Rebuild `index.html` only if `ccis-app*.js` changed (`node scripts/build-app.js`); STOP if it grows by over 100 KB (now 1.35 MB).
3. Parameters stay disabled; clinician owner Avinash has not yet supplied values (D-306), so results say `parameter-not-enabled` where a value is needed.

## Test (at most 8 cases)
1. Folder loads: 7 entries, `marketLoaded` true, no refusal.
2. The selector offers the one pathway; choosing it sets the key.
3. Import of the normal fixture: context applied, import report has no refusal.
4. Compatibility for failure-01 (kidney context missing): not "Compatible"; the kidney part reads needs data.
5. Run on the normal fixture at a typed evaluation time: results equal `.expected.json` (ids, values, states).
6. Run on failure-02 (diabetes context missing): indeterminate, never false or zero.
7. Unit-conversion refusal fixture: the refusal shows and no converted value appears.
8. Loading `market/` afterwards resets the second demo; no hostile string, `on*` attribute or network call.

**Done when:** the new test passes (1 file; never the full suite) plus the four existing wire tests if a page file changed. Two breakages each seen failing, then restored: (a) drop the pathway from the loaded market; (b) change one expected value.

**Size guard:** 1 test, at most 3 one-line page edits. If more than 3 edits are needed, STOP and split the page fix off. Real-Chrome smoke stays row 4.5g.2.
