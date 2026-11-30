# Chunk 5.2e2a: deprecation replacement pointer, declaration side (written 2026-12-01, docs only; build after owner approval)

_Phase 5. Split off 5.2e2 (rule 6): the field, its validator row, the CHANGELOG amendment and a test already use schema, validator, paperwork and test; the compat warning is a different module and becomes 5.2e2b. **This row amends the standard (CCIS-REQ-019): your "do next" on this chunk is the approval, as for A-017 and A-018.**_

**Core rules:** attach `01-core.md` too. A pointer is documentation only: it never redirects a run, never picks a version, never implies the replacement is safe or validated. Optional, so existing artefacts stay valid. Extensions stay `x-`; unknown critical fields still rejected.

**Read only (3 files, ranges only):** `ccis/schemas/manifest.schema.json` lines 52-70 (`status`, `validation`); `ccis-validator-governance.js` lines 20-32 (rule table) and 140-152 (a rule's form); `CHANGELOG.md` lines 9-17 (A-018 form).

## Amendment A-019 (standard 0.2.0, additive)
New optional manifest member `replacedBy`: object `{ id, version, note? }`. `id` follows `artefactId`, `version` follows `semver`, `note` an optional string of at most 200 characters (plain text, escaped on display). Allowed only when `status` is `deprecated` or `withdrawn`. Absent is the normal case.

## Rules (validator row `CCIS-V8-003`, layer 8, error)
1. `replacedBy` present while `status` is not `deprecated` or `withdrawn`: error at `/manifest/replacedBy`.
2. `replacedBy.id` equal to the artefact's own `id` and `version` equal to its own `version`: error (an artefact cannot replace itself). Same id with another version is allowed.
3. Whether the target exists in a market is **not** checked here (a package is validated alone); 5.2e2b reads it.

## Build (3 small edits, 1 test; no new module)
Schema: add the `replacedBy` property (`additionalProperties: false`). Validator: one rule row and the check in `ccis-validator-governance.js` (about 12 lines). `CHANGELOG.md`: entry A-019 in the A-018 form (requirements affected: none changed; change; reason; raised by this row; approved by "do next"). Test `test/ccis-replaced-by.test.js` (8 cases), hand-written manifests: deprecated with a valid pointer (no diagnostic); withdrawn with a pointer; draft with a pointer (V8-003); self-pointer (V8-003); same id, new version (ok); no pointer (unchanged); bad `version` or `id` shape (schema refusal); `note` over 200 characters (refusal).

## Verify
New test once. At most 3 breakage checks: allow a pointer on a draft; allow a self-pointer; drop the `note` length limit. Restore. Run the existing governance validator test too.

## Stop rules
If more than the schema, the governance validator and CHANGELOG must change, STOP. No compat change, no catalogue change, no "latest version" lookup.

## Done when
All pass. Next: 5.2e2b (resolve warning names the replacement, in `ccis-compat.js`), chunk file first.
