# Chunk 5.2e2b: resolve warning names the replacement (written 2026-12-06, docs only; build after owner approval)

_Phase 5. Second half of 5.2e2 (rule 6). 5.2e2a added the manifest `replacedBy` field and rule CCIS-V8-008 (D-378, D-379). Findings that shaped this row: the deprecated warning is `CMP-6-02` (limited) and the withdrawn one `CMP-6-01` (not-met), both raised only in preview mode inside `assuranceFindings(manifest, mode)` in `ccis-compat.js`. That function sees no held documents, and the generated app (`index.html`) embeds the compat module, so it must be rebuilt._

**Core rules:** attach `01-core.md` too. A pointer is documentation only: it never redirects a run, never picks a version, never implies the replacement is safe, compatible or validated. Pure: no clock, no network. Text from the manifest is shown exactly as stored (the UI escapes it). Same input gives byte-identical output.

**Read only (2 files, ranges only):** `ccis-compat.js` lines 144-150 (`finding`), 199-215 (`assuranceFindings`), 466-471 and 553-557 (the two call sites); `test/ccis-compat.test.js` lines 1-30 (fixture form) and 196 (how `CMP-6-02` is provoked).

## Rules
1. **Only the `needs` text changes.** Reason ids, states, outcomes, check states and `COMPAT_REASONS` stay as they are. No new reason id, no new outcome, no change to `detail`.
2. **Where.** `CMP-6-02` (status `deprecated`) and `CMP-6-01` when the status is `withdrawn` (not `rejected`), both preview mode. Governed-mode findings (`CMP-6-03`, `-04`) are unchanged.
3. **When a pointer is usable:** `manifest.replacedBy` is an object with string `id` and `version`, and is not the artefact's own id and version together. Otherwise it is ignored and the old text is kept, with no throw. `note` is used only when it is a string of at most 200 characters; otherwise it is dropped and the rest is kept.
4. **Text (decided here).** `Move to "<id>" <version>.` then ` This version is held here.` or ` This version is not held here.`, then, if a note exists, ` Note from the author: <note>`. Held means a document with that exact `id` and `version` is in `held`; it says nothing about its status or fit. Never the words safe, recommended, approved or validated.
5. **No pointer:** the old text (`Move to a newer version.` for deprecated; the existing withdrawn text) stays byte for byte.
6. A stray `replacedBy` on any other status is ignored.

## Build (1 module edit, 1 test, 1 generated file)
`ccis-compat.js`: `assuranceFindings(manifest, mode, docs = [])` and one small helper (about 12 lines); the two call sites pass `docs`. Then `npm run build:app` rewrites `index.html` (the `--check` test fails otherwise). Test `test/ccis-compat-replaced-by.test.js` (8 cases), snake fixtures cloned in the test, `held` passed through `resolveCompatibility`: (1) deprecated, replacement held: text names id and version, says held, state still `limited`; (2) replacement not held: says not held; (3) withdrawn with a pointer: `CMP-6-01` text names it, still `not-met`; (4) no pointer: old text exactly; (5) malformed or self pointer: old text, no throw; (6) note shown exactly, a 201-character note dropped; (7) draft with a stray pointer: no change; (8) frozen input unchanged, two runs identical, and result equal to the no-pointer run except the `needs` text.

## Verify
New test once, plus `test/ccis-compat.test.js` and `node scripts/build-app.js --check` (the module changed). At most 3 breakage checks: say "held" when it is not; honour a pointer on a draft; let a self-pointer through. Restore.

## Stop rules
If `COMPAT_REASONS`, the words or plain-error catalogue, the schema, a validator or the catalogue module must change, STOP. No redirect, no "latest version" lookup, no reading the replacement's status, no new UI wiring.

## Done when
All pass and `index.html` is rebuilt. Next: 5.3 (decision graphs), chunk file first.
