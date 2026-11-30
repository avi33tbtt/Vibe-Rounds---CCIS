# Chunk 5.2d1: population and setting filters (written 2026-12-01, docs only; build after owner approval)

_Phase 5. Follows 5.2d (`ccis-catalogue-filter.js`, pure, index only). Finding that changed this row: a pathway's `scope` is prose, not a field. The only structured population and setting live in `manifest.validation` (`version`, `population`, `setting`, `intendedUse`, all required inside it, the block optional for draft). They are in the artefact file, not the index entry. No shipped artefact carries a `validation` block yet._

**Core rules:** attach `01-core.md` too. "Validated" always carries scope; this filter finds what an artefact **states** it was validated for. It never says an artefact is suitable, safe or validated. Matching is exact text only: no case folding, no trimming, no synonyms, no similarity. An artefact with no `validation` block, no such field, or an unreadable file is left out and **counted**, never a match.

**Read only (3 files, ranges only):** `ccis-catalogue-filter.js` lines 1-58 (form to extend; one new export, existing behaviour unchanged); `ccis/schemas/manifest.schema.json` lines 54-67 (the block); `test/ccis-catalogue-filter.test.js` lines 1-20 (test form).

## Form (decided here)
New export in `ccis-catalogue-filter.js`: `filterByValidatedScope({ market, entries, filters })`. `market` is `{ index, files }` as the app loads it (`files[entry.path]` is a JSON string). `entries` is the list to narrow (normally the output of `filterCatalogue`; if absent, all index entries). `filters` has `population` and/or `setting`, each a non-empty string; both together mean AND. It returns `{ ok: true, entries, unmatchedFacet }` or `{ ok: false, code, sentence }`. Pure: no file reads, the file text is already in `market.files`. Input unchanged; index order kept; byte-identical output.

## Refusals (codes `CAT-F-005` to `007`)
`CAT-F-005`: filters not an object, an unknown key (only `population` and `setting`), or a value that is not a non-empty string. `CAT-F-006`: `market` without `index.entries` array or `files` object. `CAT-F-007`: `entries` given but not an array. No filters given returns the entries unchanged.

## Counting
`unmatchedFacet` counts entries left out because the facet could not be read: file text missing or not valid JSON, no `manifest.validation` object, or the asked field not a string. A readable value that differs is a plain non-match and is not counted.

## Build (1 module edit of about 25 lines, 1 test; no page wiring, no schema or market change)
1. Add `filterByValidatedScope` to `ccis-catalogue-filter.js`.
2. `test/ccis-catalogue-validated-scope.test.js` (8 cases) on a small in-test market (4 artefacts, hand-written): population alone; setting alone; both (AND); exact match only (different case does not match); artefact without a `validation` block counted; unreadable JSON counted, no throw; refusals 005 to 007; byte-identical runs and input unchanged.
3. `CHANGELOG.md` not touched; the 5.2d test is not edited.

## Verify
New test once, then `ccis-catalogue-filter`. At most 3 breakage checks: let a missing `validation` block match; let a case difference match; let invalid JSON throw. Restore.

## Stop rules
If more than the one export and about 25 lines are needed, or the page or compat module is touched, STOP and split. Do not infer population or setting from `scope`, names or element ids.

## Done when
All pass. Next: 5.2d2 (static compatibility filter), chunk file first. Status labels and the `validated` gate stay in 5.2e.
