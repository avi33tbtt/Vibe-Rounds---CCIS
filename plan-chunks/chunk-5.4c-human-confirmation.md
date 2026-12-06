# Chunk 5.4c: pipeline 3, human confirmation record per mapping (written 2026-12-07, docs only; build after owner approval)

_Phase 5. Last slice of row 5.4. 5.4a traces claims, 5.4b maps them to members with `confirmed: false`. This slice records a **human** decision per mapping row and answers one question: may this draft claim `validated`? The answer is no unless every mapping is confirmed by a named person and a human validation record with scope is supplied. Pure, one module, one test. No page, no schema, no change to the validator._

**Core rules:** attach `01-core.md`. Pure: the date and the reviewer are inputs, never read from a clock or the environment. Software conformance is not clinical validation. "Validated" always carries scope (version, population, setting, intended use). Nothing here sets a status; it only says whether a claim would be allowed.

**Read only (2 files, ranges only):** `ccis-pipeline-map.js` (the `rows` shape, 5.4b); `ccis-validator-governance.js` lines 141-155 (the `BEYOND_DRAFT` set and the scope checks, to match the words).

## Rules
1. Input: `{ rows, decisions: [{ member, claim, decision, reviewer, date }], validationRecord, version }`. `rows` is the 5.4b list. `decision` is `confirm` or `reject`. `reviewer` is a non-blank string of at most 100 characters; `date` is `YYYY-MM-DD` (shape only, no calendar check).
2. A decision matches a row by `member` and `claim`. A decision with no row is `PC-001`. A second decision for the same row is `PC-002` (the first stands; a change is a new run). A blank reviewer or bad date is `PC-003`.
3. Output per row: `confirmed` true only with a `confirm` decision; `rejected` with `reject`; otherwise `pending`. Rows are copied, never edited in place.
4. `canClaimValidated` is true only when: every row is `confirmed`; at least one row exists; and `validationRecord` is an object with non-blank `population`, `setting`, `intendedUse`, `reviewer`, and `version` equal to the input `version` (exact text). Otherwise false with a list of fixed reason codes (`PC-004` a row is not confirmed, `PC-005` no row, `PC-006` the validation record or its scope is missing, `PC-007` its version differs).
5. The validation record is only checked for presence and scope. Its truth is the reviewer's, not the software's.
6. Output: `{ label: 'draft', rows, canClaimValidated, reasons: [{ code }], refusals: [{ code }] }`. Codes only; never a reviewer name, claim, passage or value in a refusal or reason. A reviewer name appears only on the confirmed row it belongs to.

## Build (1 module about 70 lines, 1 test; no wiring)
New `ccis-pipeline-confirm.js` (pure, imports nothing) with `PC_REFUSALS` and `confirmMappings(input)`. Test `test/ccis-pipeline-confirm.test.js` (8 cases, hand-written): all rows confirmed with a complete record gives true; one pending row PC-004; a rejected row blocks; no rows PC-005; missing scope field PC-006; version mismatch PC-007; unknown row PC-001, duplicate PC-002, blank reviewer PC-003; byte-identical runs, input unchanged, hostile strings not echoed in reasons, purity scan (copy the 5.4b pattern).

## Verify
New test once. Existing tests pass unedited. At most 3 breakage checks: let a pending row count as confirmed; skip the version check; accept a blank reviewer. Restore.

## Stop rules
No change to `ccis-validator-governance.js`, the schemas, the SDK or the page. No real names in tests (use `Reviewer A`). If the status words need a schema change, STOP and add a row.

## Done when
All pass; row 5.4 closes. Next: 5.5a (chunk file already written).
