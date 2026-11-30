# Chunk 5.1a1: quantity parameter kind, declaration side (written 2026-11-30, docs only; build after owner approval)

_Phase 5, first step of templates 1 to 3. A threshold template needs a parameter that holds one number with a unit; the schema has only `duration`, `choice`, `set` and `criteria`. This row adds the kind `quantity` to the **declaration side only** (schema, SDK, validator typing). Reading it at run time is row 5.1a2. No package uses the kind yet; no value of any kind is shipped._

**Core rules:** attach `01-core.md` too. Thresholds are parameters supplied by a named local clinician and arrive disabled (REQ-008, REQ-029).

**Read only (5 files, ranges only):** `ccis/schemas/analytics.schema.json` lines 76-100 (parameter shape and the `allOf` rules); `ccis-sdk-analytics.js` lines 11 and 36-60 (`PARAMETER_KINDS`, `parameter`, the duration rule at line 43); `ccis-validator-semantic.js` lines 255-275 (how a parameter is typed, line 264); `CHANGELOG.md` lines 19-33 (style of A-011, A-012); `test/` the E6a1 test file for the reserved-reference row (name from `docs/TRACKER-ARCHIVE.md` row ECO-E6a1; read its first 40 lines only).

## What this row is for
Make a `quantity` parameter declarable and checkable: `units` (one or more) and `allowedRange` (`min`, `max`) are required, `enabledByDefault` must be `false`, and a `value`, `default` or `suggested` member is still refused. The validator types it as `quantity` with its units, as it does for `duration` (line 264). Nothing reads the parameter at run time yet (5.1a2).

## Build (0 new modules, 1 test, small edits)
1. `analytics.schema.json`: add `quantity` to the `kind` enum and one `allOf` rule (`units` and `allowedRange` required, as `duration`).
2. `ccis-sdk-analytics.js`: add `quantity` to `PARAMETER_KINDS`; extend the line-43 rule to cover it.
3. `ccis-validator-semantic.js`: type `quantity` like `duration` (one-line change).
4. `CHANGELOG.md`: entry **A-014** (additive, minor; standard stays 0.2.0 unless you say otherwise). **Owner approval needed for the amendment text before it is final.**
5. Regenerate validators (`node scripts/build-validators.js`) and `index.html` (`node scripts/build-app.js`); stop if `index.html` grows by over 20 KB.
6. New test `test/ccis-parameter-quantity.test.js` (8 cases, SDK and validator only): builds with `quantity` ok; missing `units` refused; missing `allowedRange` refused; `enabledByDefault: true` refused; a `value` member refused; unit not in `units` for an input it is compared to is a validator finding; the three old kinds unchanged; the bundled validator and the schema agree on a good and a bad case.

## Verify
New test file once; then the existing analytics and validator tests that name parameters (find with grep, run those files only). At most 3 breakage checks: drop the schema rule; allow `enabledByDefault: true`; drop the validator typing. Restore. `build-validators --check` and `build-app --check` match.

## Stop rules
If more than 5 modules need edits, or the bundled validator disagrees with the schema, STOP and split. Do not touch the binder, runner or executor (5.1a2). Do not ship any analytics package that uses `quantity`.

## Done when
All pass; A-014 text awaits your approval. Next: 5.1a2 (binder and runner read a supplied `quantity` value; disabled gives `parameter-not-enabled`), chunk file to be written.
