# Chunk 5.6b: cohort analytics output with provenance (written 2026-12-06, docs only; build after 5.6a is DONE)

_Phase 5. Second half of row 5.6. Wraps masked counts and per-analytic summaries in a labelled, reproducible record. Pure, one module, one test._

**Core rules:** attach `01-core.md`. Results are descriptive. Run records are immutable. No patient data leaves the device.

**Read only (2 files):** `ccis-cohort-mask.js` exports; `ccis-validation-record.js` lines 1-40 (checksum and canonical bytes habits; use the same helper, do not write a new hash).

## Rules
1. `cohortRecord({ definition, manifest, masked, analytics, evaluationTime })`. `evaluationTime` is an input, never read from a clock.
2. `analytics`: `[{ id, version, checksum, counts: { 'within': n, 'beyond': n, 'indeterminate': n } }]`, counts per **output state already produced** by the existing runner for each subject; this row only tallies them, never re-evaluates. Each tally goes through `maskCounts`.
3. Record holds: definition id, version and checksum; each analytic id, version, checksum; masking threshold; evaluation time; the fixed labels `synthetic` and `descriptive`; **no subject keys, no values**.
4. A record checksum over canonical bytes. Same inputs give the same bytes.
5. Missing analytic checksum or version refuses the record (`CP-001`); never guessed.

## Build (1 module about 50 lines, 1 test)
New `ccis-cohort-record.js`. Test `test/ccis-cohort-record.test.js` (8 cases): full record on the 30-patient fixture; masked cells in analytic tallies; CP-001; no `S-0` in the bytes; evaluation time echoed only as given; identical bytes on two runs; changing one analytic version changes the checksum; labels present.

## Verify
New test once. At most 3 breakage checks: add a subject key; skip masking on tallies; read the clock. Restore.

## Stop rules
No page, no export button, no storage. Aggregate graph (5.8) and access model (5.7) are separate rows.

## Done when
All pass; row 5.6 closes. Next: 5.8 splits.
