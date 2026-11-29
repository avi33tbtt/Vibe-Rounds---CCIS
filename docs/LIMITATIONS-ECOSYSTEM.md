# Ecosystem content limitations (standard 0.2.0, `market-ecosystem/`)

Prototype. Synthetic data only. Not for clinical use.
Written in ecosystem row E15. It sits beside `docs/LIMITATIONS.md`, which is approved and frozen for CCIS 0.1.0 and is not edited here. Each line names where it comes from. A line with no source is not here.

## What the ecosystem content is

- 22 published artefacts, all `draft`: eleven elements, six analytics packages, the pathways `basic-emr`, `dm`, `ckd` and `dm-ckd`, and the `dm-ckd` group. (`market-ecosystem/index.json`; rows C15, E12, E12c2)
- The analytics describe what is documented and how long ago. They do not say what care should be given. Rules are data-quality only. (ED-6; analytics `limitations` text)
- `dm-ckd` is composed from `dm` and `ckd` by reference and lists six optional analytics, the paired one chosen by the author. (rows C14, E12c1, E12c2; ED-148, ED-149)

## What it is not

- **No clinical owner.** All wording is synthetic demo content until a named clinician owner reviews it. (ED-2; row G8)
- **No thresholds.** Monitoring intervals and the paired window ship disabled; with no value supplied the result says `parameter-not-enabled`. The numbers in the acceptance file are test-only demo values. (ED-145, ED-146; rows E6, E8, E10, E14)
- **Local codes only.** Concept keys are in a `local` code system. No SNOMED CT, LOINC or other terminology; the `terminology-package` type is not publishable yet. (ED-7, ED-22, ED-73; rows C15, C15a, phase I)
- **No FHIR.** The apps exchange the CCIS envelope, the run record and checksummed artefacts. FHIR is a late, external export. (ED-20; phase H)
- **Not signed.** Artefacts are checksummed, not signed. (row G4, CCIS 6.2)
- **Optional content not built:** `dm.foot`, `dm.dka`, trend analytics, series operators `first` and `last`, reading a `quantity` record in a rule, and a `stale` rule that reads `asOf`. (rows C10, E11, B9a, B9b, B14b; all `LOCKED`)

## How it behaves

- **Several records for one field.** A plain input with more than one record is `conflicting`. An input with `pick: latest` takes the latest record by effective time; a tie, or an unreadable time among several, is `conflicting`. (D-048; A-012, A-013; rows E6b1, E6b2)
- **Missing data is stated.** An absent input gives `indeterminate`, never a zero or a filled-in value. (rows E5, E5a, E6a2)
- **Completeness counts fields documented, not their meaning.** A known gap: an expected item recorded as not collected can still read as complete (two TODO tests). (finding F-6)
- **Draft edits change checksums.** Ecosystem artefacts stay `0.1.0` while `draft`; when `dm-ckd` or `basic-emr` changed, its bytes and checksum changed. Anything that pins an old checksum must be refreshed. (ED-147, ED-148, ED-149)

## What was checked

- `npm run accept` has an ecosystem mode (`node scripts/accept.js --set ecosystem`): a hand-written DM+CKD envelope through the real command line, six analytics checked against hand-calculated values. The envelope is **not** an EMR export; a comparison with a real export is rows G1 and G3. (row E14; ED-150)
- Not checked: clinical correctness, real patient data, performance, the Studio flow (phase F).

## Before any real use

Clinician review, privacy and security review, licence checks and the EMR go-live gate. Nothing here is cleared for clinical use. (Studio tracker, "Before any real use")
