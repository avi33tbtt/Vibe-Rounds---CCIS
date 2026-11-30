# Chunk 5.1c2: binder reads `pick: previous` (written 2026-11-30, docs only; build after owner approval)

_Phase 5, second step of template 2 (trend). 5.1c1 made `pick: previous` declarable. This row makes the **binder** read it: the record just before the latest by effective time. The executor needs no change (it never reads the member; `record-time` of a `previous` input stays refused, X-005 and V4-003). No package uses it yet; the trend template is 5.1c3._

**Core rules:** attach `01-core.md` too. Unknown never becomes false or normal; never guess an order (ED-144).

**Read only (5 files, ranges only):** `ccis-bind.js` lines 128-165 (`latestOf`, `readContext`) and the `BINDER_VERSION` line (30); `ccis-exec.js` lines 155-162 (confirm X-005 only, no edit); `test/ccis-latest-record-bind.test.js` lines 1-40 (the build, `rec` and run helpers to copy); `CHANGELOG.md` lines 11-30 (style of A-013 and A-017).

## What this row is for
For an input with `pick: previous`, over the records of its field (entered-in-error already excluded):
1. Fewer than two records: `absent` (there is no earlier record; never `not-collected`).
2. Two or more, and any effective time unreadable: `conflicting` (as for latest, ED-144).
3. Otherwise order by time. A tie for the latest, or a tie for second place, gives `conflicting`; older ties beyond second place do not matter.
4. Otherwise bind the second-latest record with `bindRecord` (same typing and units rules as latest). No `time` is attached (record-time of a previous input is refused anyway).
The `latest` input on the same field behaves exactly as today. Both inputs of a field therefore agree: a tie at the top makes both `conflicting`.

## Build (0 new modules, 1 test, small edits)
1. `ccis-bind.js`: add `previousOf(found)` beside `latestOf` (about 10 lines) and one `else if (inp.pick === 'previous')` branch in `readContext` (about 6 lines). `readings` filled as for the other branches.
2. `BINDER_VERSION` 0.1.1 to 0.1.2 (as row 4.5g.0b did). Tests that pin `0.1.1` move to `0.1.2` (find with grep; one-line edits; if more than 3 files need it, STOP and split).
3. `CHANGELOG.md`: entry **A-018** (behaviour of the binder only; no requirement text edited). **Owner approval of the text before it is final.**
4. Rebuild `index.html` (`node scripts/build-app.js`); stop if it grows by over 20 KB.
5. New test `test/ccis-previous-record-bind.test.js` (8 cases), synthetic records: three records give the middle one (hand-calculated minutes against the evaluation time) while `latest` still gives the newest; one record: previous `absent`, latest present; no record: both `absent`; a tie for latest: both `conflicting`; a tie for second place only: previous `conflicting`, latest present; an unreadable time among two or more: previous `conflicting`; an entered-in-error newest record is ignored (previous is then the older of the rest); the result is byte-identical when the records are listed in another order.

## Verify
New test file once; then `ccis-latest-record-bind`, `ccis-bind` and `ccis-latest-record` test files only. At most 3 breakage checks: ignore the second-place tie; return the latest instead of the previous; treat one record as `not-collected`. Restore. `build-app --check` matches.

## Stop rules
If the executor, the runner or more than 2 source files need edits, STOP and split. Do not ship any package that uses `previous`. No UI change.

## Done when
All pass; A-018 text awaits your approval. Next: 5.1c3 (trend template: descriptive direction between latest and previous, same unit, no threshold, with all fixture classes), chunk file to be written; it may split.
