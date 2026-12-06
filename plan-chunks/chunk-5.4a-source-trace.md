# Chunk 5.4a: research-to-package pipeline 1, the source trace check (written 2026-12-06, docs only; build after owner approval)

_Phase 5. Row 5.4 is big (extract, clarify, draft, map, generate, verify), so it is split (rule 6). The existing `ccis-draft.js` (row 4.3) already stops a draft from publishing or validating and asks for a source or an assumption per member, but its trace is coarse (LIM-30): it only checks that a source id is named. This first slice makes a trace **checkable**. No model call, no UI, no package building._

**Core rules:** attach `01-core.md` too. Pure. A draft stays a draft. No LLM-supplied dose, threshold, band or formula: a rule with a number in its text but none in its source passage is refused. The user pastes the source text; nothing is fetched.

**Read only (2 files, ranges only):** `ccis-draft.js` lines 31-80 (builders, `acceptDraft`, source and assumption handling); `docs/LIMITATIONS.md` the LIM-30 line only (`grep -n "LIM-30"`).

## Rules
1. Input: `{ sources: [{ id, text }], claims: [{ id, statement, source: sourceId, start, end }] }`. A claim names a passage by character offsets in the pasted text (`text.slice(start, end)`), at most 400 characters.
2. A claim is **traced** only if its source exists, `0 <= start < end <= text.length`, and the passage is not empty or only spaces. Otherwise it is rejected with a fixed reason (`P-001` no such source, `P-002` bad offsets, `P-003` empty passage). The rejection never echoes the statement or the text.
3. **Number rule:** every digit run in a claim `statement` must also appear in its passage (exact text). Otherwise `P-004` (an invented number). This is the only content check; no semantic judgement.
4. Output: `{ traced: [...], rejected: [{ id, code }] }`, each traced claim carrying its passage text copy and a `confirmed: false` flag. Confirming a mapping is a later human step (5.4c). Result is labelled `draft`, never `validated`.
5. Population, setting and intended use are mandatory inputs: any missing or blank gives `P-005` for the whole request and nothing is traced.

## Build (1 module of about 60 lines, 1 test; no wiring, no page change)
New `ccis-pipeline-trace.js` (pure, imports nothing) with `P_REFUSALS` and `traceClaims(request)`. Test `test/ccis-pipeline-trace.test.js` (8 cases), hand-written: a good claim traced; unknown source (P-001); offsets out of range and `start >= end` (P-002); a spaces-only passage (P-003); a claim with the number 90 whose passage lacks it (P-004) and one whose passage has it (traced); missing population (P-005, nothing traced); hostile strings never echoed in a rejection; byte-identical runs, input unchanged.

## Verify
New test once; the purity scan pattern used by other new modules (copy, do not edit). Existing tests pass unedited. At most 3 breakage checks: skip the number rule; accept `end > length`; echo the statement in a rejection. Restore.

## Stop rules
No change to `ccis-draft.js`, the SDK, a schema or the page. No fuzzy matching of text (that is "text similarity", which never decides). If the number rule needs unit handling, STOP and split a row. Rows 5.4b (map to package members) and 5.4c (human confirmation record, `validated` blocked without it) come after.

## Done when
All pass. Next: 5.4b chunk file.
