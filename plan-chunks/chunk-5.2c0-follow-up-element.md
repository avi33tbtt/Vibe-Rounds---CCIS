# Chunk 5.2c0: the follow-up element (written 2026-11-30, docs only; build after owner approval)

_Phase 5. Split from 5.2c (template 6, follow-up due). The template needs a recorded follow-up datetime and no element in `ccis/examples/ecosystem/` has one (`core.event-times` has onset and arrival only; `core.assessment-plan` is text). This row adds that element. Template is 5.2c1._

**Core rules:** attach `01-core.md` too. The element is **documentation only**: it records that a follow-up time was written down and when. It carries no interval, no default, no schedule rule, no clinical meaning of "due". The time is always a recorded value, never computed. Unknown is never replaced by a default.

**Read only (4 files, ranges only):** `scripts/build-ecosystem-core-measures.js` lines 1-20 and 41-62 (SDK form, `when`, element 3, write loop); `ccis/examples/ecosystem/core.event-times.element.json` first 40 lines (shape to match); `test/ccis-ecosystem-core-measures.test.js` lines 1-30 (checks to copy); `scripts/market-build.js` lines 38-46 (`ECO_ORDER`, to confirm nothing changes).

## The element (decided here)
`core.follow-up` 0.1.0, written through the SDK by a new `scripts/build-ecosystem-core-follow-up.js` (about 35 lines, same form as the measures script), status draft.
- `followUpDueTime`: `datetime`, cardinality 0 to 1, epistemic states as `arrivalTime`. Label "Recorded follow-up time". Constraint text: the time someone wrote down for follow-up; never calculated here; a date without a time stays as given.
- `followUpArranged`: `boolean`, cardinality 0 to 1, same epistemic states. Label "Follow-up arranged (recorded)". Constraint text: only that an arrangement is written down, never what it is.
- Purpose text: "Records whether a follow-up is written down and the time recorded for it. It does not say when follow-up should happen."
- Sources `['clinician-entered', 'imported']`, as `arrivalTime`. Provenance and wording: ED-2 review pending, stated in the element.
- No `concept` or `ownedBy` unless the two fields fit `concept-owners.json` already (read nothing more; if unsure, omit and say so).

## Build (1 script, 1 element JSON, 1 test; no market change)
1. `scripts/build-ecosystem-core-follow-up.js`.
2. `ccis/examples/ecosystem/core.follow-up.element.json`, written by the script, byte-checked.
3. `test/ccis-ecosystem-core-follow-up.test.js` (8 cases): file equals script output and checksum pinned; validator layers all pass with no error row; both fields and their types and cardinality; epistemic list identical to `arrivalTime`; no numeric constraint, default or interval anywhere in the file; no word "due" outside the key and label; byte-identical rebuild; the market folder is unchanged (`market-build --check` still passes for all three sets).
4. Not added to `market-ecosystem/` (a later row, with its analytic). `CHANGELOG.md` not touched.

## Verify
New test once; then `ccis-ecosystem-core-measures` and `ccis-market-ecosystem`. At most 3 breakage checks: add a default value to `followUpDueTime`; drop `not-applicable` from its epistemic list; change its type to `date`. Restore.

## Stop rules
If the SDK field builder refuses `boolean` or `datetime` here, STOP and say which. If `core.follow-up` collides with an existing id, STOP. Do not touch `ECO_ORDER`, the market folders or any template.

## Done when
All pass. Next: 5.2c1 (template 6, follow-up due), chunk file first.
