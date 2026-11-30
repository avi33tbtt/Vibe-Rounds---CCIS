# EMR rows for the diabetes and CKD bridge (written 2026-11-30, docs only)

Paste these rows into `EMR_TASK_TRACKER.md` in the EMR Enhancer repo, status `TODO` (unlocked by the owner 2026-11-30; CCIS rows 4.5g.0, 4.5g.0b and 4.5g.1 are `DONE`) (the CCIS runner cannot run the DM/CKD analytic before 4.5g.0b: D-310). Clinician owner: Avinash (CCIS D-306). Synthetic data only. Prototype. Not for clinical use.

Why: the bridge (`scripts/demo-map.js`) maps only `snake-envenomation-timing` to `snake.envenomation-timing` and one pathway. CCIS now ships a diabetes and CKD folder (`market-diabetes-ckd/`, 10 hand-calculated fixtures). EMR concept ids differ from CCIS ids (found in DM3), so each EMR id needs an explicit map entry; an unknown id must throw, as today.

| ID | Plan file | Task | Status | Date | Size guard | Notes |
|----|-----------|------|--------|------|------------|-------|
| DD1 | (write chunk first) | Seed a synthetic diabetes plus CKD demo case through the real routes (HbA1c, glucose, creatinine, eGFR with units and result times; `demo:seed` extension, idempotent) | TODO |  | 1 script edit, 1 test | No threshold, dose or drug. Values are synthetic. |
| DD2 | (write chunk first) | `demo-map.js`: map the DM and CKD element, concept ids, select words, units and versions to the CCIS names for `diabetes.glycaemia-documentation`, `ckd.kidney-function-documentation` and the pathway; unknown value or version throws; input untouched; output validates against the CCIS envelope schema | TODO |  | 1 script edit, 1 test (8 cases) | Units are mapped by name only, never converted (CCIS 0.1.3 declares conversions). Keep the snake map unchanged. |
| DD3 | (write chunk first) | Second end-to-end test: seed DM/CKD case -> envelope -> map -> real CCIS CLI with `--market market-diabetes-ckd` -> import -> acknowledge; compare to the CCIS `.expected.json` | TODO |  | 1 test, `npm run demo:run` option | Needs the CCIS repo as a sibling (`CCIS_PATH`). Parameters stay disabled until Avinash supplies values. |
