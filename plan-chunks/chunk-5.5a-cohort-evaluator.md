# Chunk 5.5a: cohort definition and three-valued eligibility evaluator (written 2026-12-06, docs only; build after owner approval)

_Phase 5. Row 5.5 is big (definition, evaluator, manifest, ~30 patients), so it is split (rule 6): 5.5a evaluator, 5.5b fixtures and manifest. This slice is one pure module and one test. No page, no schema file, no market change._

**Core rules:** attach `01-core.md`. Pure: no clock, no random, no file access. Synthetic data only. Unknown never becomes false. A cohort definition is **definition data only**: it never holds member ids (the market screen L-002 refuses cohort or membership names, so a definition is never published with membership).

**Read only (2 files, ranges only):** `ccis-rules-bind.js` lines 1-53 (how a `ccis-context/1` observation is matched: `concept.codes` with `system: 'local'`, `status`, entered-in-error ignored); `ccis-exec.js` the three-value helpers only (`grep -n "indeterminate" ccis-exec.js | head`).

## Rules
1. Definition (plain object): `{ id, version, criteria: [{ id, concept, test }], combine: 'all' | 'any' }`, 1 to 8 criteria. `concept` is a local concept key. `test` is one of `present`, `absent`, `explicitly-negative`, `not-applicable`, a **state test only**. No number, no unit, no comparison, no threshold (those need a clinician parameter, a later row).
2. Per criterion, per subject context: `true` when a non-entered-in-error record for the concept is in the tested state; `false` only when a record is present in a **different known** state; `indeterminate` when there is no record, the state is `unknown` or `not-collected`, or more than one record disagree. Absent is not false.
3. `combine: all`: any false gives false; else any indeterminate gives indeterminate; else true. `any`: any true gives true; else any indeterminate gives indeterminate; else false.
4. Output per subject: `{ subject, state: 'eligible' | 'not-eligible' | 'indeterminate', reasons: [{ criterion, state, refs }] }`. `refs` are record ids only, never values. `subject` is the caller's opaque key, never read from the context.
5. A malformed definition or context is refused with a fixed code (`CO-001` definition, `CO-002` context), never echoing input.

## Build (1 module about 70 lines, 1 test; no wiring)
New `ccis-cohort.js` (pure) exporting `CO_REFUSALS` and `evaluateCohort({ definition, subjects })`, where `subjects` is `[{ key, context }]`, output sorted by key. Test `test/ccis-cohort.test.js` (8 cases, hand-written): all and any truth tables on tiny contexts; absent gives indeterminate not false; entered-in-error ignored; two disagreeing records give indeterminate; CO-001 and CO-002 with hostile strings not echoed; a numeric `test` refused; byte-identical runs with input unchanged; no record value in any output.

## Verify
New test once; copy the purity-scan pattern of other new modules. Existing tests pass unedited. At most 3 breakage checks: absent returns false; `any` ignores indeterminate; echo input in a refusal. Restore.

## Stop rules
No threshold or number in a criterion. No change to the market, schemas, SDK or page. If the definition needs a schema file, STOP and add a row.

## Done when
All pass. Next: 5.5b chunk file.
