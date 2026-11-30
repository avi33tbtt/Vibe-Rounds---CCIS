# Chunk 4.5g.0b: second demo 7c: the binder reads `string` inputs (written 2026-11-30, docs only; build after owner approval)

_Phase 4. Needs 4.5g.0 (done). Split off 4.5g.1 by rule 6 (D-310). Probe 2026-11-30, nothing kept: with the one-line change below, all six outputs of `normal-01-targets` equal its `.expected.json` through the real runner (`runForPage`), including `documentedFactCount` 4._

**Core rules:** attach `01-core.md` too.

**Read only (4 files):** `ccis-bind.js` lines 28-31 and 100-122 (`BINDER_VERSION`, `bindRecord`); `test/ccis-bind-numbers.test.js` lines 1-20 and the last test (helpers `mk`, `bind`, `refusal`; the E5a "still refused" case); `test/ccis-bind.test.js` lines 275-279 (the version pin); `ccis/fixtures/diabetes-ckd/index.json` (names and `parameters` only).

## What this row is for
The binder (0.1.0) refuses `string` inputs with B-005, so the real runner fails on the diabetes and CKD analytic, which reads two (`diabetesTypeStatement`, `kidneyDiseaseStatement`). Without this row the page and the EMR cannot run the second demo.

## Build (0 new modules, 1 test file, 3 small edits)
1. `ccis-bind.js` `bindRecord`: before the final `return fail('B-005')`, a `string` branch exactly like `code`: the record must have `kind: 'string'` and a string value, else B-004; it returns `{ state: 'present', value: { t: 'text', v: o.value } }`. Explicit states are handled above it already. `boolean` and `date` stay B-005. Do NOT return a present state with no value: the probe showed the fact count then reads 2, not 4.
2. `BINDER_VERSION` to `'0.1.1'`; the pin in `test/ccis-bind.test.js` line 277 follows. Nothing else uses it (grep found no other reference).
3. `test/ccis-bind-numbers.test.js`: the E5a case "string, boolean and date inputs are still refused" becomes "boolean and date" only (one word list edit).

## Test: `test/ccis-bind-string.test.js` (at most 6 cases)
1. A `string` input binds to a present text value; the wrong kind or a non-string value is B-004.
2. An explicit state (absent, unknown, not collected) on a string input passes through unchanged.
3. `boolean` and `date` inputs are still B-005.
4. Through `runForPage` on `market-diabetes-ckd/` with the pathway applied to an in-memory copy (D-309), for every fixture whose `parameters` is `none`: each result's id, kind and value or state equals the `.expected.json` entry.
5. The free text of a statement never appears in `record.results` (JSON search for the fixture's string).
6. The snake market still runs to its expected results (one snake fixture, same check).

**Done when:** the new test, `test/ccis-bind.test.js` and `test/ccis-bind-numbers.test.js` pass (3 files); `npm run accept` once still passes 6/6 (it pins the snake demo bytes). Two breakages each seen failing, then restored: (a) revert the string branch; (b) return `{ state: 'present' }` with no value (case 4 must fail on the count).

**Size guard:** about 3 lines of source, 2 one-line test edits, 1 test. If any snake byte changes or an old test needs more than the two edits, STOP and split. Add one DECISIONS row: the binder keeps the text only in memory and never in results (D-311).
