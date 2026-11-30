# Chunk 4.6d: wire the clinician view into the page, rebuild `index.html`

_Phase 4. Needs: 4.6c (done). No schema change, no new module. The guidance wording is still a draft (D-320): the wired page shows the draft sentence, and the review must be done before the page is shown to anyone as a demo._

**Core rules:** attach `01-core.md` too.

**Read only:** `ccis-app.js` lines 36-60 and 100-120 (state objects, `refreshRun`, run and results mounting), `ccis-app.template.html` (whole, 1 KB), `test/ccis-app-dmckd-wire.test.js` lines 1-60 (jsdom page helpers: picking `market-diabetes-ckd`, applying the pathway in memory, running), and `test/ccis-app-results-wire.test.js` lines 100-120 (a pin on `window.ccisApp`).

## What this row is for

The clinician reading appears on the page under Results and follows every run. Nothing else changes: the technical results view stays as it is.

## Build (0 new modules, 1 test, 5 small edits, rebuild)

1. `ccis-app.template.html`: one line `<section id="clinician"></section>` after `<section id="results"></section>`.
2. `ccis-app.js`: `import { mountClinicianView } from './ccis-app-clinician-view.js';` next to the other view imports.
3. `ccis-app.js`: `let clinicianView = null;` beside `resultsView`.
4. `ccis-app.js`: in `onRun` add `clinicianView?.show({ ok: true, record, skipped });`; in `refreshRun` add `clinicianView?.reset();` (a changed market, import or choice never leaves a stale reading). Mount it in the same style as the results view: root `document.getElementById('clinician')`, `onState` ignored (`() => {}`) because **no new key is added to `window.ccisApp`** (same choice as D-135): this avoids editing the five tests that pin that key list.
5. `node scripts/build-app.js` to rebuild `index.html`, then `--check`.

The view is never given the context, snapshot or import result, only `{ ok, record, skipped }` as the results view is.

## Test (8 cases, new `test/ccis-app-clinician-wire.test.js`, jsdom over `index.html` with scripts run)

1. On load, the `#clinician` section holds the title, the five guidance headings, the draft-wording sentence and "No run yet."
2. Picking `market-diabetes-ckd`, importing `normal-01-targets` (pathway applied in memory), choosing the pathway and running: six rows, "sampleGap Documented in the record. 150 min".
3. The `sampleWithinWindow` row reads "Needs a local setting that is switched off." with no value.
4. `out-of-scope-01-hba1c-not-performed`: two "Needs data that is not in the record." rows, no value.
5. The technical `#results` section still shows its headline (unchanged).
6. Changing the pathway choice or clearing the import resets the clinician section to "No run yet.".
7. `Object.keys(window.ccisApp)` is unchanged (the existing list), and no storage or network call is made while running (spy on `fetch`, `XMLHttpRequest`, `localStorage` as the other wire tests do).
8. A refused or failed run leaves "No run yet." or the fixed failure sentence, never a row.

## Verify

New test once; then `ccis-app-results-wire.test.js`, `ccis-app-dmckd-wire.test.js` and `ccis-app-build.test.js` once each (pins must still hold, none edited). Breakage checks (at most 2): remove the `refreshRun` reset (case 6 fails); remove the `onRun` show (case 2 fails). Restore. `index.html --check` passes after the rebuild.

## Stop rules

If a pin test fails because of the new section, stop and name the test; do not edit it silently. If `index.html` grows by more than 20 KB, stop and report.

## Done when

The page shows the clinician reading after a run and resets on any change; the pins hold. Next: 4.6e (sweep, accessibility, limitations entry). The wording review is still owed.
