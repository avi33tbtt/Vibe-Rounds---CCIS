# Chunk 5.2e1: catalogue status label and validation record (written 2026-12-01, docs only; build after owner approval)

_Phase 5. Split off 5.2e (rule 6). Findings that changed the row: the nine lifecycle statuses and the rule "validated needs a validation block" already exist (`manifest.schema.json` lines 11-17 and 52-67; `ccis-compat.js` `STATUSES`, `VALIDATED`, `assuranceFindings` lines 173-229, codes `CMP-6-02`, `-04`, `-06`). Not yet there: a catalogue-side reading of status that says whether a "validated" claim is **credited**, and shows the stated record. The deprecation pointer needs a new manifest field (schema, validators, CHANGELOG): that is 5.2e2, not here._

**Core rules:** attach `01-core.md` too. "Validated" always carries scope. A label states what an artefact **claims**; it never says safe, suitable or approved. Schema-valid alone never reaches "credited". Nothing is inferred; text is shown exactly as stored. Pure: no file reads, no clock.

**Read only (3 files, ranges only):** `ccis-compat.js` lines 173-176 (`STATUSES`, `VALIDATED`, `scopeOk`) and 199-224 (rules to match, not import); `ccis-catalogue-filter.js` lines 15-17 (`isObj`, `refuse` form); `test/ccis-catalogue-static-compat.test.js` lines 1-14 (market loading form).

## Form (decided here)
New module `ccis-catalogue-status.js`, one export: `statusRecord({ market, entry })`. `market` is `{ index, files }`; `entry` is one index entry (`id`, `version`, `status`, `path`). Returns `{ ok: true, status, label, credited, record, reason }` or `{ ok: false, code, sentence }`. Input unchanged; byte-identical output. Imports nothing from the compat module (the nine statuses are listed locally, a test compares them with `STATUSES`).

## Rules
1. `status` is read from the **index entry**. Labels: draft "Draft", submitted "Submitted", in-review "In review", reviewed "Reviewed", validated "Validated", conditionally-validated "Conditionally validated", deprecated "Deprecated", withdrawn "Withdrawn", rejected "Rejected". Any other status: `label` null, `credited` null, `reason` says the status is not one this catalogue knows. Not guessed.
2. `credited` is `null` for every status except `validated` and `conditionally-validated`. For those it is `true` only when the artefact file (`market.files[entry.path]`, JSON text) has `manifest.validation` as an object with string `version`, `population`, `setting`, `intendedUse` and `validation.version === entry.version`; otherwise `false`, with `reason` naming which part failed (no block, a field missing, version differs, file unreadable).
3. `record` is the four stated fields copied exactly when the block is readable (for any status), else `null`. Never padded, trimmed or merged.
4. The index status and the file's `manifest.status` are not compared here; a different file status is not hidden: `reason` is not used for it (out of scope, noted for 5.2e2).

## Refusals (codes `CAT-S-001`, `002`)
`CAT-S-001`: `market` without `index` object and `files` object. `CAT-S-002`: `entry` not an object, or `id`, `version`, `status` or `path` not a string.

## Build (1 new module of about 40 lines, 1 test; no page wiring, no schema, compat or market change)
`test/ccis-catalogue-status.test.js` (8 cases), hand-written in-test market: draft with no block (label, `credited` null, `record` null); validated with a matching block (credited true, record exact); validated with a block for another version (false, reason names version); validated with no block (false); conditionally-validated with a matching block; unknown status (label null); unreadable JSON on a validated entry (false, no throw); refusals plus a check that the nine local statuses equal `STATUSES` from `ccis-compat.js`, byte-identical runs, input unchanged.

## Verify
New test once. At most 3 breakage checks: credit a validated claim with another version; credit one with no block; let invalid JSON throw. Restore.

## Stop rules
If the schema, compat module, page or market must change, STOP. Do not add a `validated` filter, ranking, colour or "safe" wording.

## Done when
All pass. Next: 5.2e2 (deprecation pointer), chunk file first; it needs your approval for a manifest schema amendment.
