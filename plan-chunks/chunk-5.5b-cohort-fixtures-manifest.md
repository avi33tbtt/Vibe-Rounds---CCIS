# Chunk 5.5b: synthetic cohort fixtures and the manifest (written 2026-12-06, docs only; build after 5.5a is DONE)

_Phase 5. Second half of row 5.5. Needs `ccis-cohort.js` from 5.5a. Data and one small function; no page._

**Core rules:** attach `01-core.md`. Synthetic data only, labelled so in every file. No real names, dates of birth or ids; subject keys like `S-001`. The manifest holds reasons and counts, **never** a member list in a published artefact (L-002); it stays a local run output.

**Read only (2 files):** `ccis-cohort.js` exports (`grep -n "export"`); one existing small context under `ccis/fixtures/diabetes-ckd/` (the shape to copy; first 60 lines).

## Rules
1. 30 synthetic contexts in `ccis/fixtures/cohort/subjects.json` (`{ key, context }`), concepts from the diabetes and CKD elements. Spread on purpose: about 10 clear eligible, 8 clear not eligible, 12 hard cases (absent, unknown, not-collected, two disagreeing records, entered-in-error only).
2. One definition `ccis/fixtures/cohort/definition.json` (3 criteria, `combine: all`, state tests only).
3. `expected.json` is **hand-calculated**: per subject state and reasons, plus counts `{ eligible, notEligible, indeterminate, total }`. Counts must sum to 30.
4. Manifest function `cohortManifest(result)` added to `ccis-cohort.js`: `{ definition: { id, version }, counts, byReason: [{ criterion, state, count }] }`. Counts only; no subject keys; no masking here (5.6a).

## Build (1 function about 20 lines, 3 JSON files, 1 test)
Test `test/ccis-cohort-fixtures.test.js` (8 cases): result equals `expected.json` for all 30; counts sum to total; hard cases never become not-eligible; manifest has no subject key (scan the text for `S-0`); manifest identical across two runs; shuffled subject order gives the same manifest; fixture files carry the synthetic label; a subject with only entered-in-error records is indeterminate.

## Verify
New test once, plus the 5.5a test. At most 3 breakage checks: change one expected state; let entered-in-error count; leak a key into the manifest. Restore.

## Stop rules
No real-looking data. If hand-calculation of 30 cases is too long for one chat, STOP and split to 5.5b1 (first 15) and 5.5b2.

## Done when
All pass. Next: 5.6a chunk file.
