# Chunk 4.5g.2: second demo 9: real-Chrome smoke for the diabetes and CKD demo (written 2026-11-30, docs only; build after owner approval)

_Phase 4. Needs 4.5g.1 (done; the jsdom proof of the same path). One test file, no module, no page edit. Same idea as row 3.10a, on the second market folder._

**Core rules:** attach `01-core.md` too.

**Read only (4 files):** `test/ccis-app-browser.test.js` lines 1-75 (Chrome lookup, skip rule, `openPage`, `pick`, `api`); `test/ccis-app-dmckd-wire.test.js` lines 8-14 and 90-100 (pathway key, in-memory envelope copy, how expected values are compared); `ccis/fixtures/diabetes-ckd/normal-01-targets.expected.json`; `ccis/fixtures/diabetes-ckd/unit-conversion-01-undeclared-unit.expected.json`.

## What this row is for
Prove in a real headless Chrome what jsdom cannot, on the second demo: the committed `index.html` under the real CSP, the real folder input and file chooser reading `market-diabetes-ckd/` (real `File.text`, real SHA-256 over seven entries), then import, run and export with no request except the page file itself.

## Build (0 modules, 1 test file of 4 cases, 0 page edits)
New `test/ccis-app-dmckd-browser.test.js`. Copy the small helpers from the snake browser test (same skip rule: no Chrome skips locally, fails when `CI` is set). Do not edit the snake test and do not add a shared helper file (D-325). The shipped fixtures list no applied pathway (D-309), so the test writes an in-memory copy with `applied.pathways` set to `diabetes-ckd.documentation-path@0.1.0` to a file in the OS temp folder, and picks that file; it never edits a fixture. Evaluation time `2026-01-01T00:00:00Z`, typed into the page.

## Test (4 cases)
1. Boots on the page under the real CSP, no console errors, no CSP violations; picking `market-diabetes-ckd/` through the real chooser gives `marketLoaded` true, seven entries, no refusal, and only `file:` requests.
2. Normal fixture (`normal-01-targets`): import accepts every record; choose the pathway; Run gives six results, `failed` false; each value in the page's results equals `.expected.json` (same comparison as jsdom case 5); `exportState().verified` is true.
3. Kidney context missing (`failure-01`): the page does not read Compatible and the Run button stays off (D-312); no results appear.
4. Undeclared creatinine unit (`unit-conversion-01`): no converted number appears and the other results stay; the page never shows zero for a missing value. No request left the page file in cases 2 to 4.

## Verify
Run only the new file, once. **Skipped is not passed:** if Chrome is missing here and every case is skipped, the row stays `IN PROGRESS`, the summary says so, and you run it on your machine (`CHROME_PATH` if needed). Breakage checks (at most 2, only if Chrome ran): (a) drop the applied pathway from the temp envelope (case 2 fails); (b) change one expected value (case 2 fails). Restore both.

## Stop rules
If a case fails because the page assumes snake, STOP: the fix is a new row, not an edit here. Do not edit `index.html`. Over 8 cases or a second helper file: STOP and split.

## Done when
The four cases pass in a real Chrome (not skipped), breakages seen failing then restored. Next: nothing is unlocked after this row except the EMR rows (other repo); wording review by Avinash is still owed.
