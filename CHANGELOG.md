# CCIS Change Log

Newest first. The standard follows semantic versioning (CCIS-REQ-012 in `SPEC.md`; the amendment rule below implements CCIS-REQ-019).

## 0.1.0 (2026-11-25)

- **Status:** the first release target (plan section 7, row 3.11), frozen. Gate C passed: `npm run accept` 6/6, the negative tests pass, and the owner approved `docs/LIMITATIONS.md` on 2026-11-25 ("approve limitations").
- **Contains:** the snake slice (one pathway, two analytics), the CLI, the browser page, `npm run accept` and the negative tests.
- **Version:** `package.json` is 0.1.0. The tag `v0.1.0` is made by the owner (`git tag v0.1.0`).

## A-020 (2026-12-06): stage `maxVisits`, bounded cycles (0.2.0)

- **Requirements affected:** none changed; no requirement text is edited (CCIS-REQ-019, the amendment rule, applied).
- **Change:** a pathway stage may carry the optional member `maxVisits`, an integer from 1 to 20. It is a technical bound, not a clinical number. A cycle of transitions that holds a stage with `maxVisits` is bounded and no longer gets the warning CCIS-V5-007. New rows: CCIS-V5-056 (error: `maxVisits` on a stage that no cycle passes through) and CCIS-V5-057 (warning: the bound is declared only; a run does not count visits yet). Existing packages stay valid.
- **Reason:** a bound cannot be inferred from data, so a loop must declare one before the checker can call it bounded (gap G-09).
- **Raised by:** row 5.3b (`plan-chunks/chunk-5.3b-bounded-cycles.md`).
- **Approved:** by the project owner on 2026-12-06, by approving `plan-chunks/chunk-5.3b-bounded-cycles.md` ("do next").

## A-019 (2026-12-01): manifest `replacedBy` pointer (0.2.0)

- **Requirements affected:** none changed; no requirement text is edited (CCIS-REQ-019, the amendment rule, applied).
- **Change:** a manifest may carry the optional member `replacedBy` (`id`, `version`, optional `note` of at most 200 characters). It is allowed only when `status` is `deprecated` or `withdrawn` and may not name the artefact's own id and version (new validator rule `CCIS-V8-008`, layer 8, error). It is documentation only: it never redirects a run and says nothing about the replacement's safety or status.
- **Reason:** a catalogue reader and the compat warning (row 5.2e2b) need to say which artefact replaces a deprecated one.
- **Raised by:** row 5.2e2a (`plan-chunks/chunk-5.2e2a-replaced-by-field.md`).
- **Approved:** by the project owner on 2026-12-01, by approving `plan-chunks/chunk-5.2e2a-replaced-by-field.md` ("do next").

## A-018 (2026-11-30): binder reads `pick: previous` (0.2.0)

- **Requirements affected:** none changed; no requirement text is edited. Behaviour of the run binder only (CCIS-REQ-019, the amendment rule, applied).
- **Change:** for an input with `"pick": "previous"` the binder (0.1.2) binds the second-latest record of its field by effective time, with the same typing and unit rules as `latest`. Fewer than two records gives `absent`. An unreadable effective time among two or more records, a tie for the latest, or a tie for second place gives `conflicting`; an order is never guessed. Older ties do not matter. No time is attached. The executor is unchanged. No package uses `previous` yet.
- **Reason:** a trend (row 5.1c3) compares two readings of one field; A-017 made the second reading declarable but nothing read it.
- **Raised by:** row 5.1c2 (`plan-chunks/chunk-5.1c2-previous-pick-binder.md`).
- **Approved:** by the project owner on 2026-11-30, by approving `plan-chunks/chunk-5.1c2-previous-pick-binder.md` ("do next").

## A-017 (2026-11-30): input member `pick: previous`, declaration side (0.2.0)

- **Requirements affected:** none changed; no requirement text is edited (CCIS-REQ-019, the amendment rule, applied).
- **Change:** An analytics input may declare `"pick": "previous"`: the record just before the latest by effective time. It is allowed only beside an input with `"pick": "latest"` on the same element and field, once per field (new validator row CCIS-V4-019). `record-time` of a `previous` input is still refused (CCIS-V4-003). The analytics schema, the SDK input builder and the validator accept and check it. Nothing reads it at run time yet.
- **Reason:** A trend (row 5.1c3) compares two readings of one field; today an input can take only the latest.
- **Raised by:** row 5.1c1 (`plan-chunks/chunk-5.1c1-previous-pick-declaration.md`). The binder and executor follow in row 5.1c2.
- **Approved:** by the project owner on 2026-11-30, by approving `plan-chunks/chunk-5.1c1-previous-pick-declaration.md` ("do next").

## A-016 (2026-11-30): linear conversions apply `offset` (0.2.0)

- **Requirements affected:** none changed; no requirement text is edited. Behaviour of the run binder and the executor only (CCIS-REQ-043: a conversion is named, versioned and declared).
- **Change:** a conversion of kind `linear` gives `amount * factor + offset`, with `offset` taken as 0 when absent. `ccis-bind.js` uses it for a supplied parameter value (duration to minutes, quantity to its first unit); `ccis-exec.js` uses it in `convert`. An `offset` that is present and not a finite number is refused X-015 (an existing rule id). Nothing is rounded. Every conversion that exists today has no `offset`, so its result does not change. The replaced demo runner `ccis-demo-exec.js` still ignores `offset`.
- **Reason:** the schema and the SDK accepted `offset` but the engine ignored it, so a conversion such as `[degF]` to `Cel` would have given wrong numbers without a warning. Needed by row 5.1b1b.
- **Raised by:** row 5.1b1a (`plan-chunks/chunk-5.1b1a-conversion-offset.md`).
- **Approved:** by the project owner on 2026-11-30, by approving `plan-chunks/chunk-5.1b1a-conversion-offset.md` ("do next").

## A-015 (2026-11-30): binder and runner read a supplied `quantity` parameter value (0.2.0)

- **Requirements affected:** none changed; no requirement text is edited. Behaviour of the run binder and the runner only (CCIS-REQ-029 applied: a parameter arrives disabled).
- **Change:** `ccis-bind.js` reads `{ value: { amount, unit } }` for a parameter of kind `quantity`: `amount` a finite number, `unit` one of the parameter's `units`. `allowedRange` is read in the first listed unit; a value in another listed unit needs a declared linear conversion into the first, else it is refused. Range ends are inclusive; anything else is B-008. A parameter not supplied stays disabled. `ccis-run.js` records the entry (`value`, `units`, `suppliedBy`) as for `duration`.
- **Reason:** Threshold templates (row 5.1b) need a supplied number with a unit. Completes the declaration work of A-014.
- **Raised by:** row 5.1a2 (`plan-chunks/chunk-5.1a2-quantity-run.md`).
- **Approved:** by the project owner on 2026-11-30, by approving `plan-chunks/chunk-5.1a2-quantity-run.md` ("do next").

## A-014 (2026-11-30): parameter kind `quantity`, declaration side (0.2.0)

- **Requirements affected:** CCIS-REQ-008 and CCIS-REQ-029 (applied: a numeric threshold is a parameter that arrives disabled, with units and an allowed range); CCIS-REQ-019 (the amendment rule applied). No requirement text is edited.
- **Change:** An analytics parameter may have `"kind": "quantity"`. Like `duration` it requires `units` and `allowedRange`, `enabledByDefault` must be `false`, and it carries no value, default or suggestion. The analytics schema, the SDK (`PARAMETER_KINDS`, `parameter`) and the validator typing accept it; the validator types it as a quantity with its units. Nothing reads it at run time yet (row 5.1a2); no package uses it.
- **Reason:** Threshold templates (row 5.1b) need one number with a unit that a local clinician supplies; `duration`, `choice`, `set` and `criteria` cannot hold it.
- **Raised by:** row 5.1a1 (`plan-chunks/chunk-5.1a1-quantity-parameter.md`).
- **Approved:** by the project owner on 2026-11-30, by approving `plan-chunks/chunk-5.1a1-quantity-parameter.md` ("do next").

## A-013 (2026-11-29): binder picks the latest record for `pick: latest` inputs (0.2.0)

- **Requirements affected:** none changed; no requirement text is edited. Behaviour of the run binder only.
- **Change:** For an input declared `"pick": "latest"`, `ccis-bind.js` binds the record with the latest `effective` time and passes that time to the executor, so `record-time` reads it. An unreadable effective time among several records, or a tie for the latest, gives `conflicting` and is never guessed. Entered-in-error records are ignored as before. Inputs without `pick` are unchanged: several records are `conflicting` (D-048). Additive: no existing analytic uses `pick`.
- **Reason:** monitoring-gap analytics (rows E6, E8, E10) need the time of the latest record.
- **Raised by:** row E6b2 (`plan-chunks/chunk-E6b2-ccis-latest-record-binder.md` in the Studio repo). Completes the language work of A-012.
- **Approved:** by the project owner on 2026-11-29, by approving `plan-chunks/chunk-E6b2-ccis-latest-record-binder.md` ("do next").

## A-012 (2026-11-29): `pick: latest` input and reserved reference `record-time` (0.2.0)

- **Requirements affected:** CCIS-REQ-063 (the executor stays pure: the record time is an input); CCIS-REQ-019 (the amendment rule applied).
- **Change:** An analytics input may carry `"pick": "latest"`. Analytics expressions may use the leaf `{ "ref": "record-time", "id": "<input key>" }`, which reads as an instant for `time-diff`. The analytics schema, the SDK (`recordTime`), the validator typing (V4-003 when the input is undeclared or has no `pick`) and the executor accept it. `evaluateOutput` takes an optional `time` instant on a present input; without a valid time the reference gives an unknown (`unreadable`), never a number. Additive in 0.2.0: an artefact that does not use it is byte-identical. A rule pack still refuses it. The binder wiring is row E6b2.
- **Reason:** Monitoring-gap analytics (rows E6, E8, E10) need the time of the latest record of an input.
- **Raised by:** row E6b1 (`plan-chunks/chunk-E6b1-ccis-latest-record-language.md` in the Studio repo).
- **Approved:** by the project owner on 2026-11-29, by approving `plan-chunks/chunk-E6b1-ccis-latest-record-language.md` ("do next").

## A-011 (2026-11-29): reserved reference `evaluation-time` (0.2.0)

- **Requirements affected:** CCIS-REQ-063 (the executor stays pure: evaluation time is an input); CCIS-REQ-019 (the amendment rule applied).
- **Change:** Analytics expressions may use the leaf `{ "ref": "evaluation-time" }` (no id), which reads as an instant for `time-diff`. The analytics schema, the SDK (`runTime`), the validator typing and the executor accept it; `evaluateOutput` takes an optional `evaluationTime` instant, and a run that uses the reference without a valid one is refused (X-019). Additive in 0.2.0: an artefact that does not use it is byte-identical. A rule pack still refuses it.
- **Reason:** Monitoring-gap analytics (rows E6, E8, E10) need the time since a record; the engine could not read the evaluation time.
- **Raised by:** row E6a1 (`plan-chunks/chunk-E6a1-ccis-evaluation-time-language.md` in the Studio repo). The binder wiring is row E6a2.

## A-010 (2026-11-29): binder reads numeric records (0.2.0)

- **Requirements affected:** none changed; no requirement text is edited. Behaviour of the run binder only.
- **Change:** `ccis-bind.js` binds one present `integer` or `quantity` record as a number with its unit. A kind mismatch, a non-integer or non-finite value, or a unit not declared by the input is refused `B-004`; no conversion. An integer record without a unit takes the input's single declared unit, and with several declared units is refused. Types `string`, `boolean` and `date` stay `B-005`. Additive: inputs of type `datetime` and `code` read as before.
- **Reason:** found in row E5: a vital-sign record could not run from an envelope.
- **Raised by:** row E5a (`plan-chunks/chunk-E5a-ccis-bind-numbers.md` in the Studio repo).
- **Approved:** by the project owner on 2026-11-29, by approving `plan-chunks/chunk-E5a-ccis-bind-numbers.md` ("do next").

## A-009 (2026-11-28): operators and standard 0.2.0 (0.2.0)

- **Requirements affected:** CCIS-REQ-107 and CCIS-REQ-108; CCIS-REQ-019 (the amendment rule applied).
- **Change:** The executor gains `min`, `max` and `coalesce` (three-valued; operator set 0.2.0; refusals X-017 and X-018). The validator, the compatibility check and the importer accept standard 0.2.0, 0.1.0 artefacts still validate, and the strict concept and group rules start at minor 2. Record stamps stay 0.1.0.
- **Reason:** The ecosystem plan needs rules and analytics that compare values, and one standard version that carries the new members.
- **Raised by:** rows B9 and B19 (`plan-chunks/chunk-B9-exec-min-max-coalesce.md`, `chunk-B19-standard-0-2-0.md` in the Studio repo).
- **Approved:** by the project owner on 2026-11-28, by approving `plan-chunks/chunk-B20-docs-amendments.md` ("do next"). The text of `ccis/SPEC.md` is not edited; only matrix rows REQ-095 to REQ-108 are appended.

## A-008 (2026-11-28): rule packs (0.2.0)

- **Requirements affected:** CCIS-REQ-102 to CCIS-REQ-106; CCIS-REQ-019.
- **Change:** A new artefact type `rule-pack`: class `data-quality` only; no number, threshold or parameter value in a rule; each rule has fires, does-not-fire and not-evaluated tests; parameters arrive disabled; a prompt carries the rule id, pack version, pack checksum and record ids, never values; the reviewer is never the author.
- **Reason:** The EMR needs visible data-quality prompts that never order or change data, and clinical prompts wait for a named clinician owner (ED-2, ED-6).
- **Raised by:** rows B10 to B14a and B17.
- **Approved:** by the project owner on 2026-11-28, by approving `plan-chunks/chunk-B20-docs-amendments.md` ("do next"). The text of `ccis/SPEC.md` is not edited; only matrix rows REQ-095 to REQ-108 are appended.

## A-007 (2026-11-28): entry form, contexts and composition (0.2.0)

- **Requirements affected:** CCIS-REQ-099 to CCIS-REQ-101; CCIS-REQ-019.
- **Change:** A pathway may carry a layout-only `entryForm` (sections, element and section items, row groups) and `contexts`. Composition is by reference and matches fields by concept key, never by label; a conflict report names the owner, the users, the unit and the blockers.
- **Reason:** The EMR entry form is a pathway, and two pathways must share a field once.
- **Raised by:** rows B5 to B8a and B16a.
- **Approved:** by the project owner on 2026-11-28, by approving `plan-chunks/chunk-B20-docs-amendments.md` ("do next"). The text of `ccis/SPEC.md` is not edited; only matrix rows REQ-095 to REQ-108 are appended.

## A-006 (2026-11-28): concept keys and ownership (0.2.0)

- **Requirements affected:** CCIS-REQ-095 to CCIS-REQ-098; CCIS-REQ-019.
- **Change:** A field may carry a concept key in the `local` code system (optional `concept`, `contexts`, `ownedBy`). A concept has exactly one owner element; others reference it; the market refuses a second owner (M-014). A new local `terminology-package` holds keys, value sets and replacement links; no licensed code list. Note: `docs/TRACEABILITY.md` calls the checksum amendment (REQ-093, 094) "A-005" while this file uses A-005 for administrations; both are left as written (ED-61).
- **Reason:** Concepts must follow a patient across pathways without matching by label.
- **Raised by:** rows B1 to B4, B15 and B16.
- **Approved:** by the project owner on 2026-11-28, by approving `plan-chunks/chunk-B20-docs-amendments.md` ("do next"). The text of `ccis/SPEC.md` is not edited; only matrix rows REQ-095 to REQ-108 are appended.

## A-005 (2026-11-26): envelope section administrations (0.3.0)

- **Requirements affected:** CCIS-REQ-082 and CCIS-REQ-084 (clarified, not changed); CCIS-REQ-019 (the amendment rule applied).
- **Change:** the context envelope gains one optional section, `administrations`. Each item has a classified concept id, an `outcome` (`given`, `held`, `refused`, `unknown`), status, source class, provenance, recorded time, and optionally an effective time, an `orderRef` and a `correctionOf`. It has no free-text member (no dose, reason, note, route or site). A section needs envelope version 0.3.0 or later; entered-in-error and `unclassified` entries are never kept; held and refused are never a dose; `orderRef` is carried as given and not checked. Accepted administrations are read into the context but not yet bound to analytics (D-229).
- **Reason:** the EMR row R5h needs to export the medication administration record without free text.
- **Raised by:** rows E2a, E2b and E2c (`plan-chunks/chunk-E2a-envelope-administrations-schema.md`, `chunk-E2b-envelope-administrations-importer.md`, `chunk-E2c-envelope-administrations-paperwork.md`).
- **Approved:** by the project owner on 2026-11-26, by approving those chunk files ("do next"). `ccis/SPEC.md` text is not edited (D-214); the version numbers of the package, the standard and the importer are unchanged (D-215).

## A-004 (2026-11-26): envelope sections for the EMR (0.2.0)

- **Requirements affected:** CCIS-REQ-082 and CCIS-REQ-084 (clarified, not changed); CCIS-REQ-019 (the amendment rule applied).
- **Change:** the context envelope gains four optional sections. `problems`, `allergies` and `orders` share one classified-item shape: a classified concept id, a closed lifecycle (`active`, `resolved`, `stopped`, `cancelled`, `replaced`, `unknown`), status, source class, provenance and recorded time, and no free-text member. `results` reuse the observation shape. A section needs envelope version 0.2.0 or later; a 0.1.0 envelope that carries one is refused. Entered-in-error items and items with the reserved concept `unclassified` are never kept (reported rejected or unmapped). Accepted items and results are read into the context but are not yet bound to analytics or put in the run snapshot (D-211). 0.1.0 envelopes and fixtures stay valid and give identical contexts.
- **Reason:** the EMR rows R3i and R4j need to export problems, allergies, orders and results without free text.
- **Raised by:** rows E1a, E1b and E1c (`plan-chunks/chunk-E1a-envelope-sections-schema.md`, `chunk-E1b-envelope-sections-importer.md`, `chunk-E1c-envelope-sections-paperwork.md`).
- **Approved:** by the project owner on 2026-11-26, by approving those chunk files ("do next"). `ccis/SPEC.md` text is not edited (D-214); the version numbers of the package, the standard and the importer are unchanged (D-215).

## A-002 (2026-11-23): kinds of result (gap G-04)

- **Requirements affected:** CCIS-REQ-070 (outputs checked against a declared output contract); clarifies, does not change, CCIS-REQ-066.
- **Change:** an output contract declares one kind per output: `value` (a typed quantity, time or integer with unit), `classification` (one of declared labels) or `table` (declared columns). `series` is not part of 0.1.0. Any output may also end in one of five declared non-value states: `needs-data`, `indeterminate`, `not-applicable`, `conflict`, `parameter-not-enabled`. A state is reported, never converted into a value.
- **Reason:** the book (Ch6 section 7.2) names several kinds of result, and the spec only required that outputs match a declared contract.
- **Raised by:** task 1.3 (`plan-chunks/chunk-1.3-schemas-analytics.md`).
- **Approved:** by the project owner on 2026-11-23, by approving that chunk file ("proceed"). `ccis/SPEC.md` text is not edited; this entry is the amendment. `A-001` is reserved for gap G-01 (informant source class) and has not been raised.

## 0.1.0-draft (2026-11-22)

First draft baseline of `ccis/SPEC.md`: normative requirements in words only, each with an id `CCIS-REQ-nnn` and a rationale; the eight validator layers by name; and an empty requirements matrix (test column unfilled).

Not included, by design: schemas, field-level shapes, validator rule catalogue, compiler algorithm, storage formats, CLI and module interfaces, FHIR Mode mapping tables, cohort contracts. These belong to Stage 2 or later.

## Amendment rule

The specification is prototype-baselined in Phase 0 and is not frozen. It is frozen at CCIS 0.1.0.

1. A gap or error found after this baseline is recorded here as a **numbered amendment** (`A-001`, `A-002`, and so on), in the order raised.
2. Each amendment states: the requirement ids affected, the change, the reason, and the task that exposed it.
3. An amendment takes effect only after the project owner approves it, and the approval is recorded in the entry.
4. Requirement ids are never reused. A withdrawn requirement keeps its id and is marked withdrawn.
5. Amendments are added; entries above are never edited after the fact.
