# Chunk 5.3c: the walker follows a bounded loop (written 2026-12-06, docs only; build after owner approval)

_Phase 5. Today `walkPathway` refuses any revisit of a stage with `W-006` ("The stages of the pathway loop back."). Row 5.3b let a stage declare `maxVisits` (A-020, 1 to 20). This row lets the walker re-enter such a stage up to that many times and refuse beyond it. A stage without `maxVisits` behaves exactly as before. The walker never guesses an exit._

**Core rules:** attach `01-core.md` too. Pure, same input gives byte-identical output. Unknown never becomes false or normal. Fail closed: when the bound is reached the walk is refused, not ended.

**Read only (2 files, ranges only):** `ccis-walk.js` lines 20-45 (refusal table) and 120-165 (`walkPathway`); `test/ccis-walk.test.js` lines 1-25 (helpers only).

## Rules
1. A stage whose `maxVisits` is an integer may be entered up to that many times. Entering it once more refuses with new `W-009` ("A stage was entered more often than its declared limit."). A stage with no `maxVisits` keeps `W-006` on its second entry.
2. Counting uses a map stage id to count in place of the `seen` set; the first entry is visit 1.
3. A `route` entry and a `trace` entry for a stage that declares `maxVisits` carry `visit: n`. Entries for other stages are unchanged, so every existing result stays byte-identical.
4. Each pass reads the same context, so a loop whose outcome does not change will reach the bound and be refused with `W-009`. That is the honest result of a static context and is not worked around.

## Build (1 module edit of about 12 lines, 1 test, rebuild if the page embeds the walker)
`ccis-walk.js`: add `W-009` to the refusal table; visit counter; `visit` members as in rule 3. Test `test/ccis-walk-loop.test.js` (8 cases), hand-written clones of the snake pathway with a loop transition added: unbounded loop still `W-006`; loop with `maxVisits: 1` refuses `W-009` on the second entry; `maxVisits: 3` refuses on the fourth; `visit` appears only on the bounded stage in route and trace; a pathway with no loop is byte-identical to its result before the edit (compare with the committed walk fixtures); a loop whose first pass ends the walk (outcome `end`) is never refused; a malformed `maxVisits` (checked by schema first) gives `W-001`; two runs byte-identical.

## Verify
New test once, `test/ccis-walk.test.js`, and `node scripts/build-app.js --check` (rebuild if it fails). Existing tests pass unedited. Close gap G-09 in `docs/TRACEABILITY.md` (one line: static check V5-056/057 and the walker bound). At most 3 breakage checks: ignore `maxVisits`; count from 0; add `visit` to every route entry. Restore.

## Stop rules
No schema, validator or SDK change. If an existing walker test needs editing, STOP: the new member leaked into the default path. No run-time bound inference, no default bound, no exit guessing.

## Done when
All pass. Next: 5.4 chunk file (research-to-package pipeline; will split).
