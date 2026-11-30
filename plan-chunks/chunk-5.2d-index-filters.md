# Chunk 5.2d: catalogue filters read from the index alone (written 2026-11-30, docs only; build after owner approval)

_Phase 5. First slice of catalogue discovery. One pure module, one test. Only filters whose answer is already in a market index entry. Population, setting, compatibility, decision node and evidence are later rows (5.2d1, 5.2d2, 5.2d3, 5.2e)._

**Core rules:** attach `01-core.md` too. Unknown never matches by accident: an entry with no value for a filtered facet is **left out and counted**, never treated as a match or as a non-match. Filtering only lists; it never ranks, recommends or hides a warning.

**Read only (4 files, ranges only):** `ccis-app-catalogue.js` lines 100-140 (how index entries and `provides`/`requires`/`references` are read; do not edit); `market-ecosystem/index.json` first 60 lines (entry shape; nothing else); `test/ccis-app-catalogue-pathway.test.js` lines 1-30 (test form to copy); `ccis-compat.js` lines 1-20 (import style only).

## Form (decided here)
`ccis-catalogue-filter.js`, pure, bundle-safe, no clock, no DOM. `filterCatalogue({ index, filters })` returns `{ ok: true, entries, unmatchedFacet: <count> }` or `{ ok: false, code, sentence }`. Input is not changed; output order is the index order; output is byte-identical for the same input.

## The filters (all optional, combined with AND; an empty `filters` returns every entry)
- `type`: one of `pathway`, `contextual-element`, `element-group`, `analytics-package`.
- `status`: one of `draft`, `reviewed`, `validated`, `deprecated`. Read as written in the entry; an unrecognised value matches only an explicit `status` filter of that same text.
- `concept`: an id found in the entry's `provides` or `requires`.
- `requiredData`: an id found in the entry's `requires` only.
- `inPathway`: `id@version` of a pathway; keeps entries that the pathway's index `references` name (one level; groups are not expanded).

## Refusals (codes `CAT-F-001` to `004`)
Filters not an object; unknown filter key (no silent ignore); a value of the wrong type or outside the lists above; `index.entries` missing or not an array. A reference to a pathway that is not in the index gives an empty list with `unmatchedFacet` unchanged and a sentence naming the missing pathway, not a refusal.

## Build (1 module of about 70 lines, 1 test; no page wiring, no market or schema change)
1. `ccis-catalogue-filter.js`.
2. `test/ccis-catalogue-filter.test.js` (8 cases) on a small in-test index of 6 hand-written entries: each filter alone; AND of two; empty filters; entry without `requires` left out and counted; unknown key refused; wrong type refused; missing pathway named; same input gives identical output and the input is unchanged.
3. `CHANGELOG.md` not touched.

## Verify
New test once. Then the real `market-ecosystem/index.json` through the module in a one-off check (not committed): `type: pathway` gives 4 entries, `inPathway: dm@0.1.0` lists its 11 references. At most 3 breakage checks: let a missing facet match; let an unknown key pass; let the filter reorder entries. Restore.

## Stop rules
If an entry's `provides` or `requires` is not an array of strings in the real index, treat it as missing (counted), do not guess. If the module needs the page, the compat module or more than one new dependency, STOP and split.

## Done when
All pass. Next: 5.2d1 (population and setting from pathway `scope`), chunk file first.
