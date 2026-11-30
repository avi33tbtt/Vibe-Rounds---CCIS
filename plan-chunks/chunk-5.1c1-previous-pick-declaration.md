# Chunk 5.1c1: input member `pick: previous`, declaration side (written 2026-11-30, docs only; build after owner approval)

_Phase 5, first step of template 2 (trend). A trend needs two readings of one field. Today an input can take only the latest record (`pick: latest`). This row lets an input declare `pick: previous`: the record just before the latest, by effective time. **Declaration side only** (schema, SDK, validator). Reading it at run time is 5.1c2; the trend template is 5.1c3. No package uses it yet._

**Core rules:** attach `01-core.md` too. A trend here is descriptive: it never says better, worse or concerning, and ships no threshold (REQ-008).

**Read only (5 files, ranges only):** `ccis/schemas/analytics.schema.json` lines 55-70 (input shape, the `pick` member at line 64); `ccis-sdk-analytics.js` lines 20-30 (input builder, `pick` at line 25); `ccis-validator-semantic.js` lines 235-250 (V4-003, the `pick` check at line 244); `CHANGELOG.md` lines 19-40 (style of A-012, A-016); `test/` the E6b1 test file (name from `docs/TRACKER-ARCHIVE.md` row ECO-E6b1; first 40 lines only).

## What this row is for
Make `pick: previous` declarable and checkable. Rules: it is allowed only on an input whose element and field equal those of another input in the same analytic that has `pick: latest` (a previous reading means nothing alone); at most one `previous` input per element and field; it must not be read through `record-time` (only the latest has a recorded time reference in 0.2.0; V4-003 keeps refusing it). Nothing reads the member at run time yet.

## Build (0 new modules, 1 test, small edits)
1. `analytics.schema.json`: change `pick` from `const: latest` to `enum: [latest, previous]`; update its description.
2. `ccis-sdk-analytics.js`: `pick: oneOf(['latest', 'previous'])` (line 25).
3. `ccis-validator-semantic.js`: new row **CCIS-V4-019**: a `previous` input with no `latest` input on the same element and field is an error; a second `previous` for the same field is an error. V4-003 unchanged (record-time on `previous` stays refused).
4. `CHANGELOG.md`: entry **A-017** (additive, minor; standard stays 0.2.0 unless you say otherwise). **Owner approval needed for the amendment text before it is final.**
5. Regenerate validators (`node scripts/build-validators.js`) and `index.html` (`node scripts/build-app.js`); stop if `index.html` grows by over 20 KB.
6. New test `test/ccis-pick-previous.test.js` (8 cases, SDK and validator only): `previous` beside a `latest` builds and validates; `previous` alone gives V4-019; two `previous` for one field gives V4-019; `record-time` of a `previous` input gives V4-003; `pick: first` refused by schema and SDK; an input without `pick` unchanged; the SDK and the JSON route give identical bytes; the bundled validator and the schema agree on a good and a bad case.

## Verify
New test file once; then the existing tests that name `pick` (grep, run those files only; E6b1 and the binder tests). At most 3 breakage checks: schema back to `const: latest`; drop V4-019; allow `previous` alone. Restore. `build-validators --check` and `build-app --check` match.

## Stop rules
If more than 4 modules need edits, or the bundled validator disagrees with the schema, STOP and split. Do not touch the binder, runner or executor (5.1c2). Do not ship any package that uses `previous`.

## Done when
All pass; A-017 text awaits your approval. Next: 5.1c2 (binder reads the second-latest record; one record gives `absent`; a tie or unreadable time gives `conflicting`; executor accepts `previous`), chunk file to be written.
