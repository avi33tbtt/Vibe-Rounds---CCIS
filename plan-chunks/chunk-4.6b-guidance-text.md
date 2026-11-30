# Chunk 4.6b: clinician guidance text (pure data, wording is a draft)

_Phase 4. Needs: 4.6a (done). No schema change, no page change. **Avinash reviews the wording below before 4.6c** (D-306, D-316)._

**Core rules:** attach `01-core.md` too.

**Read only:** `ccis-app-clinician.js` lines 15-26 (the seven status names). Nothing else.

## What this row is for

The "how to read this" text shown beside the clinician view: what the screen is, what each status means, what it does not do. Text only; 4.6c draws it. It states no value, band or threshold and gives no advice.

## Build (1 new module, 1 test)

`ccis-app-guidance.js`, pure ES module (no DOM, clock, network, storage, imports). Exports a deeply frozen `GUIDANCE`:
`{ wording: { status: 'draft-unreviewed', reviewer: null }, title, sections: [{ id, heading, items: [string] }] }`.
`wording.status` stays `draft-unreviewed` and `reviewer` stays `null`: **Claude never sets them**. Only you change them after review (then 4.6c may start).

Draft wording (edit freely when you review):

- `what` "What this screen is": "This screen reads back what is recorded for this patient and run." / "It is a prototype using synthetic data. It is not for clinical use." / "It describes the record. It is not a recommendation and not decision support."
- `statuses` "What each status means": one line per status, matching 4.6a: **Documented**: "The record holds an entry. The entry is shown as recorded." / **Needs data**: "An entry this reading depends on is not in the record." / **Cannot be given**: "The record does not allow this to be stated. It is not a result of any kind." / **Conflict**: "The record holds entries that disagree. Neither is chosen." / **Does not apply**: "The reading does not apply to this record." / **Setting off**: "This needs a local setting that is switched off. No setting is supplied by this tool." / **Unreadable**: "The screen could not read the result and shows nothing."
- `missing` "Missing is not the same as absent": "A missing entry is not read as a negative finding." / "Not collected, not recorded and not applicable are kept apart."
- `limits` "What this screen does not do": "It gives no verdict, score or grading." / "It does not say what should be done or when." / "It does not replace the record or clinical judgement." / "A listed reason explains what is missing; it does not explain why."
- `use` "Before any real use": "Real data, local settings and clinical review are needed first. None are in place in this prototype."

## Test (8 cases, `test/ccis-app-guidance.test.js`, hand-written expectations)

1. `GUIDANCE` is deeply frozen; section ids are exactly `what, statuses, missing, limits, use`.
2. `wording` is `{ status: 'draft-unreviewed', reviewer: null }`.
3. The `statuses` section has exactly seven items, one per 4.6a status, each starting with its label.
4. Every item is a non-empty string of 120 characters or fewer; at most 25 items in all.
5. No digit appears anywhere (no value, band or threshold).
6. No word from the 4.6a forbidden list (normal, abnormal, high, low, overdue, due, good, poor, risk, alert, colour names) appears in any heading or item; none of "should", "must", "recommend", "advise" either.
7. Required statements are present: "prototype", "synthetic", "not a recommendation", "judgement" (case-insensitive).
8. Source scan: no DOM, clock, network, eval, no `import` lines.

## Verify

`node --test test/ccis-app-guidance.test.js` once. Breakage checks (at most 2): add a digit to an item (case 5 fails); set `reviewer` to a name (case 2 fails). Restore. No page change; `index.html --check` still matches.

## Stop rules

If a line cannot pass the forbidden-word scan without losing meaning, stop and ask you; do not weaken the scan.

## Done when

Test passes. Row 4.6b stays gated: **you review the wording, change any line, then say "wording reviewed"**. 4.6c starts only after that.
