# Chunk 4.6a: pure clinician model (no DOM, not wired)

_Phase 4. Needs: 4.5g.1a (done). No schema change, no core module change. Row 4.6 was split (rule 12) into 4.6a to 4.6e; see the tracker._

**Core rules:** attach `01-core.md` too.

**Read only:** `ccis-app-results.js` lines 40-75 (how `record.results` and `run.skipped` are read; do not import its internals), `ccis/fixtures/diabetes-ckd/failure-01-kidney-context-missing.expected.json` lines 1-40 (a result with `state` and `missingDataNotes`).

## What this row is for

A plain-language reading of a run for a clinician: what is **documented**, what **needs data**, what is **indeterminate**, what is missing and why. It never gives a verdict, a good/bad judgement, a colour, a score or a recommendation. 4.6b writes the guidance text, 4.6c draws, 4.6d wires, 4.6e sweeps and checks accessibility.

## Build (1 new module, 1 test)

`ccis-app-clinician.js`, pure ES module (no DOM, clock, network, storage, `Date`, `Math.random`, `eval`), exports frozen `CLINICIAN_SENTENCES` and `clinicianModel(run)`, taking the same `{ ok, record, skipped }` as `resultsModel`. It reads `run.record.results` itself; it does not call `resultsModel`.

Returns `{ state, headline, counts, rows, missing, note }`, plain data, deterministic, input never mutated.

1. `state`: `'none'` (no record), `'failed'` (`record.status === 'failed'`, fixed sentence, no rows), else `'completed'`.
2. `rows`: one per result in record order: `{ analytic, outputId, status, statusText, shown, why }`.
   - `status` from the result's `state`: no `state` and a present value or label gives `documented`; `needs-data` gives `needs-data`; `indeterminate` gives `indeterminate`; `conflict` gives `conflict`; `not-applicable` gives `not-applicable`; `parameter-not-enabled` gives `setting-off`. Any other state gives `unreadable` (fixed text "Not displayed: unknown result state."). Never guessed, never mapped to `documented`.
   - `statusText`: fixed plain sentence per status, e.g. documented: "Documented in the record."; needs-data: "Needs data that is not in the record."; indeterminate: "Cannot be given from the record."; conflict: "The record holds conflicting entries."; not-applicable: "Does not apply to this record."; setting-off: "Needs a local setting that is switched off."
   - `shown`: the display text only when `status` is `documented` (same rule as the results model: amount and unit, or the label; the 12-digit trim is reused by calling the same trim in one shared line, not a copy of the model). Otherwise the fixed text "No value shown." An unknown is never "0", "normal", "none" or "false".
   - `why`: the result's `missingDataNotes` as given (strings only), else empty.
3. `counts`: `{ documented, needsData, indeterminate, conflict, notApplicable, settingOff, unreadable }`, every key always present.
4. `missing`: `run.skipped` entries as `{ id, version, reason }` (outcome and reasons joined), plus omitted keys, as in the results model.
5. `headline`: "N results: A documented, B need data, C cannot be given." from counts (sentence fixed, numbers only). `note`: "Descriptive only. Not a recommendation. Prototype. Synthetic data only. Not for clinical use."
6. Forbidden in the output: the words "normal", "abnormal", "high", "low", "overdue", "due", "good", "poor", "risk", "alert", any colour name, any `recordIds`, snapshot or context copy, and any threshold. A source scan in the test checks the module text; a second check scans `CLINICIAN_SENTENCES`.

## Test (8 cases, one file `test/ccis-app-clinician.test.js`, hand-written expected statuses)

1. `normal-01-targets` run (DM/CKD market, as in the 4.5g.1 wire test): documented rows with their display text.
2. `failure-01-kidney-context-missing`: sample rows `indeterminate`, `why` carries the kidney note, none documented as a count of 2.
3. `conflicting-01`: `conflict` rows. 4. `out-of-scope-01`: `not-applicable` rows.
5. A `parameter-not-enabled` result gives `setting-off`, no value shown.
6. An unknown state gives `unreadable`; a missing run and a failed record give their fixed sentences.
7. Same input gives byte-identical output, input unchanged; counts sum to the row count.
8. Source scan (no DOM, clock, network, eval, import beyond one allowed) and the forbidden-word scan.

## Verify

`node --test test/ccis-app-clinician.test.js` once. Breakage checks (at most 2): map an unknown state to `documented` (case 6 fails); show a value for `setting-off` (case 5 fails). Restore after each. No page change, so `index.html --check` still matches.

## Stop rules

If a fixture result has a state not listed above, stop and add it as a new row; do not guess. If the shared trim needs more than a one-line export from `ccis-app-results.js`, stop and split.

## Done when

Test passes, nothing wired. Next: 4.6b (guidance text; Avinash reviews the wording before 4.6c).
