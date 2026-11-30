# Chunk 4.6e: clinician view hostile-string sweep, accessibility check, limitation entry

_Phase 4. Needs: 4.6d (done). Tests, one doc line and one table word only; the view and page are untouched. The guidance wording is still a draft (D-320)._

**Core rules:** attach `01-core.md` too.

**Read only:** `test/hostile-kit.js` (whole, `HOSTILE` and `inert`), `ccis-app-clinician-view.js` lines 20-50 (what the view draws), `ccis-app.css` lines 1-12 (colour variables and `.refusal`, `.muted`), `docs/LIMITATIONS.md` lines 46-52 (entry style), `test/ccis-app-hostile-sweep.test.js` lines 17-25 (COVERED).

## What this row is for

Proves two things about the clinician view that 4.6c and 4.6d only assumed: text from a run record cannot become markup, and the screen can be read without colour, a mouse or a pointer. Automated checks only; no person has tried a screen reader (said in the limitation line).

## Build (0 modules, 2 test files, 1 word edit, 1 doc line)

**Sweep, `test/ccis-app-clinician-sweep.test.js` (4 cases, jsdom, `HOSTILE` and `inert` from the kit).** Mount the view and show a hand-built run whose record carries each hostile string in turn in: `outputId`, `x-analytic`, a `missingDataNotes` string, a value `unit`, a classification `label`, and in `skipped` (`id`, `version`, `outcome`, `reasons`) and an `x-omitted` key.
1. Every hostile string leaves the root `inert` (no bad element, `on*`, `style`, `href`, `src`, `javascript:` attribute).
2. The hostile text appears in `textContent` verbatim (shown as text), and the element count equals a benign baseline run: a string never adds elements.
3. A 3000-character string in each field neither throws nor changes the row count; the 100-row cap holds.
4. `onState` calls never contain any hostile string.

**Accessibility, `test/ccis-app-clinician-a11y.test.js` (5 cases, jsdom plus the CSS file).**
1. Headings: exactly one `h2`; every other heading is an `h3`; none skipped or empty.
2. Exactly one `aria-live="polite"` region; the guidance is outside it; a `show` changes its text.
3. Never by colour alone: every status row's text carries its fixed status sentence; every `class` the view uses is in `{refusal, muted, small}`; no `style` attribute anywhere.
4. Keyboard: the only interactive elements are native `details` and `summary`; no `button`, `input`, `select`, `a`, no `tabindex`, no `title` or `role` attribute used for meaning.
5. Contrast, hand-calculated: WCAG ratio of `.refusal` text on its background and of `.muted` on `--bg`, light and dark, each at least 4.5, read from `ccis-app.css` variables by the test. The expected ratios are written in the test (computed by hand, not by the code under test).

**Edits.** `test/ccis-app-hostile-sweep.test.js` COVERED: change the clinician view's value to `ccis-app-clinician-sweep.test.js` (one word). `docs/LIMITATIONS.md`: add `LIM-32`: the guidance wording is a draft until the owner marks it reviewed; the reading follows the record's per-result state and shows an unknown state as unreadable; accessibility was checked by script only (structure, keyboard semantics, contrast), not by a person with a screen reader; descriptive only, not for clinical use. Sources: rows 4.6a to 4.6e.

## Verify

Both new files once, then `ccis-app-hostile-sweep.test.js` once. Breakage checks (at most 2): render `outputId` through `innerHTML` in a scratch copy (sweep case 1 fails); add a `button` to a scratch copy (a11y case 4 fails). Restore. Page unchanged: `build-app --check` matches.

## Stop rules

If a hostile string becomes markup, or a contrast ratio is under 4.5, stop and report: the fix is a new row, not an edit here. If a heading or live-region case fails, name the element.

## Done when

All pass, one limitation line added. Next: the wording review by Avinash, then 4.5g.2 (real-Chrome smoke, still LOCKED).
