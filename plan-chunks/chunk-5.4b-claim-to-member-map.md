# Chunk 5.4b: pipeline 2, map traced claims to draft members (written 2026-12-06, docs only; build after owner approval)

_Phase 5. Row 5.4b is "map traced claims to package members through the SDK builders". The builders already run inside the draft gate (`acceptDraft` in `ccis-draft.js`, row 4.3), so this slice does not build artefacts. It checks a **mapping** between the traced claims of 5.4a and the members of an artefact the gate has already accepted. This closes the coarse trace of LIM-30 for numbers. Pure, one module, one test. No page, no model call, no change to `ccis-draft.js`._

**Core rules:** attach `01-core.md`. Pure. A draft stays a draft. No LLM-supplied dose, threshold, band or formula: a number in a member value that is in no mapped passage is refused. Nothing here confirms a mapping (that is 5.4c).

**Read only (2 files, ranges only):** `ccis-draft.js` lines 55-80 (`acceptDraft`: which keys are members, `manifest` skipped, assumptions); `ccis-pipeline-trace.js` (the `traced` row shape, 5.4a).

## Rules
1. Input: `{ artefact, assumptions, traced, mappings: [{ member, claim }] }`. `artefact` and `assumptions` are the accepted draft's fields; `traced` is the `traced` list of 5.4a; `claim` is a traced claim id.
2. Members are the top-level keys of `artefact` except `manifest`. A mapping to `manifest` or an absent member is `PM-002`.
3. A mapping to a claim id not in `traced` is `PM-001` (a rejected or invented claim never maps). The same `{ member, claim }` twice is `PM-004`.
4. Every member needs at least one mapping or an entry in `assumptions`; otherwise `PM-003`. A member with both is allowed.
5. **Number rule:** every number-typed leaf in a member's value (not keys, not strings) must have its decimal text (`String(n)`) inside the passage of at least one claim mapped to that member; otherwise `PM-005`. Integers and decimals only; no unit or text handling.
6. Output: `{ label: 'draft', ok, rows: [{ member, claim, passage, confirmed: false }], unmapped: [member], refusals: [{ code, member }] }`. `ok` is true only with no refusals. Refusals carry the code and the member name only (a key from the artefact, shown only if it matches `/^[A-Za-z][A-Za-z0-9-]{0,63}$/`, else `(unreadable)`), never a value or passage. Rows sorted by member then claim.

## Build (1 module about 70 lines, 1 test; no wiring)
New `ccis-pipeline-map.js` (pure, imports nothing) with `PM_REFUSALS` and `mapClaims(input)`. Test `test/ccis-pipeline-map.test.js` (8 cases, hand-written): a full good mapping; unknown claim PM-001; mapping to `manifest` and to an absent member PM-002; a member with neither mapping nor assumption PM-003; duplicate pair PM-004; a number 90 in a member whose mapped passage lacks it PM-005, and one whose passage has it passes; hostile member names and values never echoed; byte-identical runs, input unchanged, purity scan (copy the pattern of the 5.4a test).

## Verify
New test once. Existing tests pass unedited. At most 3 breakage checks: skip the number rule; let a mapping to a non-traced claim pass; echo a value in a refusal. Restore.

## Stop rules
No change to `ccis-draft.js`, the SDK, a schema or the page. Numbers inside strings (for example `"0.1.0"`) are out of scope: if the number rule needs them, STOP and add a row. No text similarity. `confirmed` stays false; the human confirmation record is 5.4c.

## Done when
All pass. Next: 5.4c chunk file.
