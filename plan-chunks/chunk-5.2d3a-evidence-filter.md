# Chunk 5.2d3a: catalogue filter by evidence status (written 2026-12-01, docs only; build after owner approval)

_Phase 5. Split off 5.2d3 (rule 6). "Evidence status" can be read now: 5.2e1 built `statusRecord`. "Decision node" needs 5.3 (decision graphs), so it becomes 5.2d3b and stays TODO until 5.3 is DONE._

**Core rules:** attach `01-core.md` too. A filter lists what an artefact **claims**; it never says safe, suitable or approved. A claim that is not credited is never shown as validated. Nothing inferred, no ranking. Pure: no file reads, no clock.

**Read only (3 files, ranges only):** `ccis-catalogue-status.js` lines 1-43 (`statusRecord`, `STATUS_LABELS`); `ccis-catalogue-filter.js` lines 62-82 (form of `filterByValidatedScope`, codes `CAT-F-005` to `-007`); `test/ccis-catalogue-static-compat.test.js` lines 1-14 (market loading form).

## Form (decided here)
One new function in `ccis-catalogue-filter.js`: `filterByEvidence({ market, entries, filters })`. `filters` allows only `status` (one of the nine status strings) and `credited` (boolean). Same market and `entries` rules as `filterByValidatedScope`. It imports `statusRecord` and calls it per entry. Returns `{ ok: true, entries, unmatchedFacet }` or `{ ok: false, code, sentence }`. Input unchanged; byte-identical output.

## Rules
1. `status` matches the label's status exactly (`statusRecord(...).status`), including statuses the catalogue does not know (those only match if the filter string equals them).
2. `credited: true` keeps entries whose `statusRecord` has `credited === true`. `credited: false` keeps only `credited === false` (a claim that failed the check). Entries with `credited === null` (no claim made) match neither and are counted in `unmatchedFacet`, not hidden silently.
3. An entry where `statusRecord` refuses is left out and counted.
4. Empty `filters` returns the list unchanged, `unmatchedFacet` 0.

## Refusals (codes `CAT-F-008`, `009`)
`CAT-F-008`: a filter key other than `status` or `credited`, or a value of the wrong type (`status` not a non-empty string, `credited` not boolean). `CAT-F-009`: market or entries not usable (same test as `CAT-F-006` and `-007`).

## Build (1 function edit of about 25 lines, 1 test; no new module, no page wiring, no schema, compat or market change)
`test/ccis-catalogue-evidence.test.js` (8 cases), hand-written in-test market: draft entry filtered by `status: 'draft'`; validated with a matching block, `credited: true`; validated with a block for another version, `credited: false`; `credited: true` leaves out a draft and counts it; `status` plus `credited` together; invalid JSON file counted, no throw; refusals `-008` and `-009`; empty filters, byte-identical runs, input unchanged.

## Verify
New test once, plus the 5.2d1 test. At most 3 breakage checks: let `credited: true` keep a wrong-version claim; let `credited: false` keep a draft; let invalid JSON throw. Restore.

## Stop rules
If the status module, schema, compat or page must change, STOP. No "validated only" shortcut, ranking, colour or "safe" wording.

## Done when
All pass. Next: 5.2e2 (needs your schema approval), chunk file first. 5.2d3b waits for 5.3.
