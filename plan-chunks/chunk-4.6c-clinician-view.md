# Chunk 4.6c: the clinician view (module and jsdom test only, not wired)

_Phase 4. Needs: 4.6a, 4.6b (done). Started on the DRAFT wording by owner instruction ("PROCEED AHEAD", 2026-11-30); the wording marker stays `draft-unreviewed` and the view must say so on screen. No schema change._

**Core rules:** attach `01-core.md` too.

**Read only:** `ccis-app-results-view.js` lines 12-40 and 94-112 (mount, `list`, `section`, `reset`, `show`, `onState`), `ccis-app-dom.js` (allowed tags), `test/ccis-app-results-view.test.js` lines 1-30 (jsdom helpers), `test/ccis-app-hostile-sweep.test.js` lines 17-25 (the COVERED table).

## What this row is for

Draws `clinicianModel(run)` and `GUIDANCE` as a plain screen. Nothing is wired (4.6d), no hostile sweep or accessibility pass yet (4.6e).

## Build (1 new module, 1 test, 1 small edit)

`ccis-app-clinician-view.js`: `mountClinicianView({ document, root, onState })` returns `{ show(run), reset() }`. Same style as the results view: `makeDom` only (text through `textContent`, no new tags, no inline handlers, no storage, no network, no `style`, no colour). Imports only `ccis-app-dom.js`, `ccis-app-clinician.js`, `ccis-app-guidance.js`.

Layout inside `root`:
1. `h2` "Clinician reading".
2. A `p` with fixed text, shown only while `GUIDANCE.wording.status !== 'reviewed'`: "The guidance wording is a draft and has not been reviewed." It disappears only when the frozen marker says `reviewed`; the view never changes the marker.
3. A `details` (open) titled `GUIDANCE.title` holding each section as `h3` plus `ul` of its items.
4. A live region (`aria-live="polite"`) holding the reading: before any run "No run yet."; a failed run its fixed sentence; a completed run the headline, one `h3` per analytic with a `ul`, each `li`: `outputId`, then the status text, then `shown` only when the status is `documented`, then each `why` string in a nested small `ul`. Status is always words, never colour or icon alone.
5. A `Missing` `details` listing `missing` rows (or "Nothing skipped or omitted."), then the `note` line.
Row cap 100 with "and N more". `onState` gets only `{ shown, state, rows, documented, needsData, indeterminate, draftWording }`: booleans and counts, never a value, id, text or checksum.

`test/ccis-app-hostile-sweep.test.js` gets one line in COVERED naming the view and its test (4.6e writes the sweep).

## Test (8 cases, `test/ccis-app-clinician-view.test.js`, jsdom, hand-written expectations)

1. Before a run: title, all five guidance headings, the draft-wording sentence, "No run yet."
2. A completed run (the DM/CKD market as in `ccis-app-clinician.test.js`, `normal-01-targets`): six `li` rows, status texts as in 4.6a, "150 min" shown.
3. A `needs-data` and an `indeterminate` result show their status text, the `why` note and no value.
4. A failed record and `show(undefined)` show their fixed sentences, no rows.
5. `onState` carries only booleans and counts (no value text, no outputId anywhere in the call).
6. `reset()` returns to "No run yet." and zero counts; a second `show` replaces, never appends.
7. 120 results show 100 rows and "and 20 more".
8. Source scan: no `innerHTML`, storage, network, `style`, colour word, eval; imports are exactly the three named.

## Verify

New test file once, plus `ccis-app-hostile-sweep.test.js` once. Breakage checks (at most 2): show `shown` for a non-documented row (case 3 fails); drop the draft-wording sentence (case 1 fails). Restore. `index.html` is not rebuilt (not imported by the page); `--check` still matches.

## Stop rules

If a needed tag is not on the DOM allow-list, stop and split; do not edit the list here. If the COVERED check needs more than one line, stop.

## Done when

Tests pass, view not wired. Next: 4.6d wiring. Real review of the wording is still owed before 4.6d ships.
