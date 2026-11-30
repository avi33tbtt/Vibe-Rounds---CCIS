# Chunk 5.1d: template 3, score. Owner decision record first (written 2026-11-30, docs only; build after owner approval)

_Phase 5, last template. 5.1b gave the threshold form, 5.1c3 the trend form. A score is different: it needs a formula, and no model may supply one (REQ-008, REQ-029). This row writes ONE decision record and changes no code, schema, validator, executor or package. The build is a later row (5.1d2), written only after the owner answers._

**Core rules:** attach `01-core.md` too. No score name, item, weight, formula, band or cut-off is written, suggested or implied by this row, not even as an example. Those come from a named local clinician owner (D-306), never from Claude.

**Read only (3 files, ranges only):** `ccis-sdk-analytics.js` line 62 (the operator list); `ccis-exec.js` lines 36-46 (whitelist and arities: confirm there is no `mul`); `docs/USE-CASE-SNAKE.md` lines 1-12 (the no-formula rule).

## Facts found while writing this chunk
- The whitelist has `add` and `sub` but **no multiply**. A weighted sum cannot be written today.
- A `quantity` parameter (A-014) can carry a clinician-supplied number with units and an allowed range, and arrives disabled.
- `count` and `select` exist, so an **unweighted count of listed items** is expressible now.

## Build (1 doc, no code): `docs/DECISION-SCORE-TEMPLATE.md`, at most 4 KB
It states the question and four options, each with what it needs, and marks them **open**. It names no clinical score.
- **A. Item count, no weights.** Count how many declared items hold a stated state. Needs no engine change. The template would carry no formula beyond the count.
- **B. Weighted sum, weights as disabled `quantity` parameters.** Needs a new operator `mul` (an amendment: CHANGELOG, validator typing, executor arity, refusal, test). Separate rows; one operator per row.
- **C. Clinician-supplied table** (item to points) as a `table` parameter. Needs a new parameter kind. Larger; split first.
- **D. No score template in 0.1.0.** Templates 1 and 2 stay; scores are deferred to the clinician owner's first real package.

For every option the record lists: output states (`parameter-not-enabled`, `indeterminate`, `not-applicable`), how unknown items are handled (never counted as zero or as absent), and the sentence that forbids reading a total as a risk, grade or diagnosis.

## Questions the owner answers (REQ-008)
1. Which option, A to D?
2. Who is the named clinician owner who supplies any weights or points, and who reviews the wording (ED-2)?
3. If A or B: may an unknown item make the whole total `indeterminate`? (Recommended default, stated as a default only: yes.)

## Also in this row
`DECISIONS.md`: one row naming the options and that the answer is pending. Tracker: this row `DONE` only when the record exists; 5.1d2 added as `LOCKED` with the chosen option once answered.

## Verify
Read the record once: no number, no score name, no weight. No test, no code. `git status` shows only docs.

## Stop rules
If writing an option needs a clinical example, STOP and leave it out. Do not edit a shipped file. Do not add the analytic to any market folder.

## Done when
The record exists and the owner has been asked the three questions. Next: 5.1d2, written after the answer.
