# Chunk 5.2d2: static compatibility filter (written 2026-12-01, docs only; build after owner approval)

_Phase 5. Follows 5.2d1 (`filterByValidatedScope`, same module). Finding: `resolveStaticCompat` (E1) takes a pathway document, the held documents, a runtime and a request, and returns per-pathway `outcome` (`compatible`, `compatible-with-limitations`, `incompatible`, `not-eligible`; never `needs-data`, check 4 is `not-assessed`). Only pathways are checked; other types have no static result. Without a runtime, check 5 is `not-evaluable` and every pathway reads `incompatible`, which would mislead, so the runtime is required._

**Core rules:** attach `01-core.md` too. A static outcome is **never permission to run** and never says suitable or safe. No execution policy, no `mayRun`, no wording about running. Unreadable or non-pathway entries are left out and **counted**, never matched. Pure: no file reads, no clock.

**Read only (3 files, ranges only):** `ccis-catalogue-filter.js` lines 1-14 and 62-90 (imports, helpers, form to extend); `ccis-compat.js` lines 21-28 (`OUTCOMES`) and 600-604 (`resolveStaticCompat`); `test/ccis-catalogue-validated-scope.test.js` lines 1-20 (test form).

## Form (decided here)
New export in `ccis-catalogue-filter.js`: `filterByStaticCompat({ market, entries, runtime, request, outcomes })`. `market` is `{ index, files }` (`files[entry.path]` is a JSON string). `entries` is the list to narrow (normally from `filterCatalogue`; absent means all index entries). `runtime` is the caller's runtime description (the page passes `APP_RUNTIME`; this module does not import it). `request` is optional, passed through (default preview). `outcomes` is a non-empty list of keys of `OUTCOMES` except `needs-data`. Imports `resolveStaticCompat` and `OUTCOMES` from `ccis-compat.js` (pure, no new dependency). Returns `{ ok: true, entries, outcomeById, notAssessed }` or `{ ok: false, code, sentence }`. `outcomeById` maps each kept entry id to its static outcome, for display. Input unchanged; index order kept; byte-identical output.

## How it works
`held` is every readable document in `market.files` (JSON that parses to an object with a `manifest`). For each entry of type `pathway` whose file is readable, call `resolveStaticCompat({ pathway: doc, held, runtime, request })` and keep the entry when `result.pathway.outcome` is in `outcomes`. Package-level results are not used in this row.

## Refusals (codes `CAT-F-008` to `010`)
`CAT-F-008`: `outcomes` missing, not a non-empty list, or holds a key that is not an `OUTCOMES` key or is `needs-data`. `CAT-F-009`: `runtime` not an object. `CAT-F-010`: `market` without `index.entries` array or `files` object, or `entries` given but not an array. (Wrong `request` is left to the compat module's own handling.)

## Counting
`notAssessed` counts entries left out because they are not a pathway, or their file text is missing or not valid JSON. An assessed pathway whose outcome is not asked for is a plain non-match and is not counted.

## Build (1 module edit of about 25 lines, 1 test; no page wiring, no compat or market change)
1. Add `filterByStaticCompat` to `ccis-catalogue-filter.js`.
2. `test/ccis-catalogue-static-compat.test.js` (8 cases) on a small hand-written in-test market (3 pathways, 1 element, a runtime object copied from the existing `ccis-compat-static.test.js` form): outcome `compatible` only; two outcomes together; a pathway with a missing referenced element reads `incompatible` and is kept by that filter; non-pathway entry counted; unreadable JSON counted, no throw; refusals 008 to 010; `needs-data` refused; byte-identical runs and input unchanged.
3. `CHANGELOG.md`, the 5.2d and 5.2d1 tests are not edited.

## Verify
New test once, then `ccis-catalogue-filter`. At most 3 breakage checks: let a non-pathway entry match; let a missing runtime be accepted; let invalid JSON throw. Restore.

## Stop rules
If more than the one export and about 25 lines are needed, or the page, compat module or market is touched, STOP and split. Do not add run wording, `mayRun`, policy or package-level filtering.

## Done when
All pass. Next: 5.2e (status labels, validation record, deprecation pointer), chunk file first. The decision-node and evidence-status filters (5.2d3) stay waiting on 5.3 and 5.2e.
