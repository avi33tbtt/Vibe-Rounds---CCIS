# Chunk 5.3b: bounded cycles, `maxVisits` on a stage (written 2026-12-06, docs only; build after owner approval of amendment A-020)

_Phase 5. Today V5-007 only warns that transitions form a cycle ("boundedness is not checked yet", gap G-09). A bound cannot be inferred from data (D-384), so a stage in a cycle must declare one. The walker is not changed here (5.3c). A cycle with no declared bound stays a warning; promotion to error is a later row._

**Core rules:** attach `01-core.md` too. Layout and logic only: no clinical number. Pure. Unknown never becomes false or normal. A stage that is not an object is skipped, never guessed.

**Amendment A-020 (needs your approval; "do next" on this row counts as approval, as for A-014):** optional stage member `maxVisits`, an integer 1 to 20 (a technical bound, labelled not clinical, like D-034). Optional, so existing packages stay valid. Standard stays 0.2.0 (additive, D-218 pattern).

**Read only (4 files, ranges only):** `ccis-validator-semantic.js` lines 540-565 (V5-007 cycle walk); `ccis/schemas/pathway.schema.json` lines 31-48 (stage schema); `CHANGELOG.md` lines 1-24 (entry form, A-019); `ccis-sdk-pathway.js` (stage builder part only, `grep -n stage`).

## Rules
1. `CCIS-V5-056` (error): `maxVisits` on a stage that no cycle passes through. A bound with nothing to bound is a mistake.
2. `CCIS-V5-057` (warning, replaces V5-007 for that cycle): a cycle in which at least one stage declares `maxVisits` is bounded and gives no V5-007; a cycle with none keeps V5-007 unchanged (message, path, severity).
3. Cycle membership is found with the existing walk (strongly connected stages); no new graph algorithm beyond that. Unknown stage ids are skipped (V5-001 owns them).

## Build (1 schema edit, 1 SDK edit, 1 module edit, 1 CHANGELOG entry, 1 test, regenerated files)
Schema: `maxVisits` on a stage. SDK: stage builder passes `maxVisits` with the schema's rule. Validator: the two rules; V5-007 skips bounded cycles. CHANGELOG A-020. Then `npm run build` (validators) and `npm run build:app`. Test `test/ccis-validator-cycles.test.js` (8 cases), hand-written clones: unbounded cycle (V5-007 as before); bounded cycle (none); `maxVisits` outside any cycle (056); 0, 21 and 2.5 refused by the schema; two cycles, one bounded (007 for the other only); SDK and JSON routes identical through `compareRoutes`; malformed stage skipped; byte-identical runs.

## Verify
New test once, the schema, validator and SDK pathway tests, `node scripts/build-app.js --check`, `node scripts/build-validators.js --check`. At most 3 breakage checks: ignore `maxVisits`; flag a bound inside a cycle; let a non-object stage throw. Restore.

## Stop rules
Expect new codes to need entries in `ccis-plain-errors` (a byte copy from Studio: do NOT edit it) and expected-diagnostics pins: if either fails, STOP and split off a wiring row, as in 5.3a1. No walker change (5.3c), no promotion to error, no visit counting at run time.

## Done when
All pass and generated files are rebuilt. Next: 5.3c.
