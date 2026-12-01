# Vibe Rounds: Integrate, Make Usable, Teach (plan before expanding)

**Prototype. Synthetic data only. Not for clinical use.**
Written 2026-12-01 from a read of all four repos (Studio, CCIS, EMR Enhancer, Marketplace) at their `5th commit` heads.

## Goal

Before any new phase (FHIR, licensed terminology, CIP, PHR, CCIS cohort work), make the four apps work as **one product** that a clinician or clinical informatics doctor can use and learn **without a developer next to them**.

Three outcomes:

1. **Integrates well.** One path from "write a pathway" to "see results on a case", run end to end, repeatable, with no hand-assembly.
2. **Good UI.** One look, plain words, empty screens that tell you what to do next.
3. **Tutorials.** Short, role-based, in the app, using safe sample data.

## Repositories

| Short name | Repo | Role |
|---|---|---|
| **Studio** | https://github.com/avi33tbtt/Vibe-Rounds---Clinical-Intelligence-Studio | Authoring tool (elements, pathways, rules, publish bundle). Holds the master ecosystem tracker. |
| **CCIS** | https://github.com/avi33tbtt/Vibe-Rounds---CCIS | The standard, validators, CLI, browser results app. |
| **EMR** | https://github.com/avi33tbtt/Vibe-Rounds---EMR-Enhancer-App | Clinician app and server (Node + PostgreSQL). |
| **Marketplace** | https://github.com/avi33tbtt/Vibe-Rounds---Marketplace | Shared store of published artefacts (served by Pages). |

## How to use this file (working protocol)

**You say "do next".** I then:

1. Take the **first task** below whose `Needs` are all done (or the task ID you name). One task per "do next".
2. Do the work in fresh clones, run the tests that apply, and fix what I break.
3. Update **this file** (tick the box, add a line to the Progress log at the bottom).
4. Give you **one zip per changed repo** (for example `studio-changes.zip`) plus a short note. Each zip contains **only the added or changed files, at their repo-relative paths**, and a `CHANGES.txt` listing every file and whether it is new, changed or deleted.
5. Tell you exactly what to do next in plain steps, including anything **only you** can do (marked **(YOU)**).

**What you do with a zip, per repo:**
1. `git pull` so your copy is current, then create a branch (for example `u0-2-fix-tests`).
2. Unzip over the repo folder, keeping paths. Delete any file listed as *deleted* in `CHANGES.txt`.
3. Run the commands I list in the note (usually `npm test`, sometimes `npm run build`).
4. Commit and push. Open a pull request, or merge if you are the only reviewer.
5. Tell me the result. If a test fails on your machine, paste the failing lines and I will fix them in the next round.

**Rules for the work itself:**
- I never touch generated files by hand. If a page must be rebuilt (`index.html` in Studio or CCIS), I run the build and include the result, and I say so.
- Marketplace released files are never changed (see its `PUBLISHING.md`).
- Nothing is marked done until its "Done when" is checked. A task I cannot finish in the sandbox (needs your machine, Docker, an account, a person) is marked **(YOU)** or **blocked**, with the reason.
- Where a task is big, I write a chunk file first and split it (your size-guard rule). Task IDs start with `U` so they do not clash with `F`, `G`, `R`, `E`.
- Sandbox limits: I can run Node and tests here, but I have no Docker, so EMR tests that need PostgreSQL may be skipped or only runnable on your side. I will say so each time.

Suggested home for this file: the Studio repo root, with each phase mirrored as rows in `STUDIO_TASK_TRACKER.md` (I can do that as a task if you want).

Tags: **(YOU)** = only you can do it (clinical judgement, accounts, decisions, real users). **S/M/L** = rough size.

---

## 1. What I found (the evidence behind the plan)

### Who the users are
| Persona | Does what | Main app | Today's barrier |
|---|---|---|---|
| **Clinician** | Records a case, applies a pathway, reads results, acknowledges | EMR Enhancer, results views | Mostly fine in the EMR; results wording is good but only in CCIS |
| **Clinical informatician** | Writes elements, pathways, rules; reviews and approves packages | Studio, EMR Review/Library | Studio is an unstyled form; heavy jargon; many manual file steps |
| **IT / admin** | Runs servers, imports, keys | EMR, CLI, Marketplace | Well documented, but only for developers |

### UI state (I opened each page in a browser)
- **Studio** (`index.html`): unstyled browser-default controls stacked in a column ("Choose Files", dropdowns, "Check", "Nothing has been checked yet."). No visual hierarchy, no sense of order. First screen asks you to choose "a copy of the market/ folder", which a clinician will not know how to do.
- **CCIS app** (`index.html`): same, and `ccis-app.css` is 12 lines. "Load a market first." repeated in every section.
- **EMR Enhancer**: the only polished one (tabs, cards, side panel, badges). Still has developer-facing leftovers: "Codes & FHIR **VERIFY: PLANNED**", "Demo patient fields (not linked to a registered patient)", `LLM fields and codes are drafts until verified` in the banner.
- Good news: the **banners are consistent and honest** everywhere ("Synthetic data only. Not for clinical use"). Keep that.

### Language a clinician will not understand (seen in UI or primary docs)
artefact, checksum, envelope / context envelope, market folder, concept ownership, concept package, workspace, publish bundle, pin / pinned version, informatician (as a permission), rule pack, analytics package, run record, `parameter-not-enabled`, blocker codes like `CCIS-V3-004`, `C2-IMM-CHANGED`.

### Tutorials and help today
- **None** in Studio. **None** in EMR as in-app help.
- CCIS has one good piece: `ccis-app-guidance.js` ("How to read this screen", status meanings, "missing is not the same as absent"). Its wording is still `draft-unreviewed`.
- Docs are developer runbooks (`E2E-RUNBOOK.md`, `DEMO-RUNBOOK.md`, `PUBLISH-TO-MARKETPLACE.md`).

### Integration state
The intended path is real but is **a chain of manual file hand-offs**:

`Studio "Download all"` -> rename `__` back to folders by hand -> `merge-market.js` + `check-market.js` -> pull request -> Marketplace -> `npm run packages:seed` (or Import tab) -> record a case -> download envelope -> `ccis-cli run` -> `POST` run record.

Specific gaps already admitted in your own trackers and runbooks:
- E2E path "**was not run end to end in one go**" (`E2E-RUNBOOK.md`). The acceptance envelope was **written by hand, not exported** (open gap G3).
- EMR bridge maps **one** CCIS package (snake demo). DM/CKD needs EMR-DD1 to DD3.
- EMR `DEMO-RUNBOOK.md` is "**not yet followed on a clean machine**"; page "not tried in a real browser by the build sessions"; `DEMO-SCRIPT.md` still **DRAFT**.
- CCIS known baseline test failures: `ccis-app-hostile-sweep` (remote view not covered), `ccis-import` (c) concept-unclassified, `snake-fixtures` index. CCIS `accept.js` path bug still open (Studio G2 note).
- Studio real-Chrome download cases (F32/F36b) failed in the sandbox; you run them.
- Marketplace `docs/PUBLISHING.md` out of date (G5); **real Pages address unconfirmed** (C0); CCIS `--market-base` example is a placeholder.
- Version pinning is spread over four places: Studio `vendor/ccis/PIN.json` (`97a98951`), EMR `contracts/SOURCE.json`, Marketplace CI pin, CCIS HEAD. Nothing checks they agree.
- Repo hygiene: `... - v1.zip` committed inside CCIS and EMR; two near-duplicate EMR docs (`IMPORT-AND-RULE-HAZARDS.md` and `IMPORT-RULE-HAZARDS.md`).
- **G8 (YOU)** is still TODO: no named clinician owner, so all content is draft demo content. Tutorials must not imply clinical validity.

### Not verified by me
I read code, trackers and docs and looked at each app's **first screen**. I did **not** run `npm test`, start Postgres, or click through the flows. Treat the test and flow claims above as taken from your own trackers, not re-proven.

---

## 2. Rules this plan must obey (from your own decisions)

- **Static and serverless pages with strict CSP.** Studio and CCIS are one hashed inline script. No CDN fonts, no tour libraries from the web, no analytics. Bundle everything; use a system font stack. (ED-4, ED-152)
- **Nothing kept in the browser** in Studio (ED-4, ED-153). So tutorial progress cannot use localStorage there. Tours are stateless (restart each time) unless you decide otherwise (D-U3).
- **Synthetic data only.** Tutorials ship their own synthetic sample data, clearly labelled.
- **No treatment advice.** Tutorial wording describes the record and the process. No thresholds, doses, recommendations (CCIS D-008, ED-6).
- **Hostile-string rule.** Any new text shown from data goes through the existing safe-DOM helpers and gets a hostile-string test (F30/F31 pattern).
- **Size guard.** Keep modules under your line guards; split rows when needed.
- **Banner stays.** Never remove "Synthetic data only. Not for clinical use."
- **Ids and codes never change for wording.** Plain-language labels are a *display layer*; checksums and concept keys stay byte-identical.

---

## 3. Decisions I need from you (answer when you reach the task that needs it)

| ID | Question | My default if you do not answer |
|---|---|---|
| **D-U1** | Where does the "run everything together" script live? New small repo (`Vibe-Rounds---Hub`) vs a folder in Studio | Folder in Studio `scripts/` (no fifth repo yet) |
| **D-U2** | Plain-language names for "artefact", "envelope", "market", etc. (table in Appendix A) | Use my proposals, marked draft, until a clinician reviews |
| **D-U3** | May tutorials remember progress? (browser storage conflicts with ED-4) | No. Stateless tours, a "Start here" checklist the user can re-open |
| **D-U4** | Is a hosted demo allowed (GitHub Pages) for tutorials, or only local files? | Static Pages only, synthetic data, same CSP rules |
| **D-U5** | Add `axe-core` as a pinned dev dependency for accessibility tests (like `puppeteer-core`, needs your OK) | Ask before adding |
| **D-U6** | Who are the 3 clinicians and 3 informatics doctors for testing? | Blocked until named (task U5.1) |

---

## 4. The plan

Order matters: **Phase 0 -> 1 -> 2 -> 3 -> 4 -> 5 -> 6**. Phases 2 to 4 can overlap once Phase 1's path runs. Do not start UI polish on a path that still breaks.

### Phase 0: Known-good baseline (everything builds, tests green, versions agree)

- [x] **U0.1 (YOU, S)** Fresh-clone smoke on a clean folder/machine for all four repos, following each README exactly. Write every failed step into a short table in this file (appendix B).
  - *Done when:* each repo's `npm ci` + its README quick-start works, or each failure has a task.
  - *Done 2026-12-01 (reported by you):* no failed steps reported, so Appendix B stays empty.
- [x] **U0.2 (M)** Fix the known red tests: CCIS hostile-sweep (cover remote view), CCIS `ccis-import` (c), CCIS `snake-fixtures` index, CCIS `accept.js` path bug.
  - *Needs:* U0.1. *Done when:* CCIS `npm test` and `npm run accept` pass with **no** "known baseline" excuses; update CCIS tracker notes.
  - *Done 2026-12-01 in the sandbox:* `npm test` 1986 pass, 0 fail, 26 skipped (they need Chrome; the 2 `# TODO F-6` lines are known gaps, not failures); `npm run accept` and `--set ecosystem` PASS 6/6. Re-run both on your machine after applying the CCIS zip. What was wrong is in the Progress log below.
- [x] **U0.3 (YOU, S)** Run Studio real-Chrome download cases 4 and 5 on your machine and report.
  - *Done when:* pass, or a fix row exists.
  - *Done 2026-12-01 (reported by you).*
- [x] **U0.4 (M)** **Pin agreement check.** One script (in Studio `scripts/`) that reads Studio `vendor/ccis/PIN.json`, EMR `contracts/SOURCE.json`, Marketplace CI pin, and CCIS HEAD, and prints a table; fails if they disagree. Add a "compatibility table" doc: which version of each app works with which.
  - *Done when:* script runs on the four checkouts and the table is in `docs/COMPATIBILITY.md`.
  - *Done 2026-12-01:* `scripts/check-pins.js` (tests: `test/check-pins.test.js`), table in `docs/COMPATIBILITY.md`. First run says **DISAGREE**: four different CCIS commits are in use (see that page). Moving the pins is a separate decision; no task for it yet.
- [x] **U0.5 (S)** Marketplace: confirm and enable Pages; record the real address (tracker C0); fix `docs/PUBLISHING.md` to match the actual Studio flow (G5).
  - *Done when:* `https://avi33tbtt.github.io/Vibe-Rounds---Marketplace/index.json` loads and docs match reality.
  - *Part done 2026-12-01:* docs half (G5) done: Marketplace `docs/PUBLISHING.md` step 1 now describes the real Studio flow and step 5 points at `CONTRIBUTING.md`. **Still open, (YOU):** in the Marketplace repo go to Settings > Pages, publish from branch `main`, folder `/ (root)`; then open the address above in a browser and tell me what you see. I could not check it from the sandbox (no access to github.io). Box stays unticked until you confirm.
  - *Confirmed 2026-12-01 (you):* the Marketplace `index.json` is served at the Pages address above. Ticked.
- [x] **U0.6 (S)** Repo hygiene: move the `v1.zip` files out of CCIS and EMR (to Releases); merge or delete the duplicate EMR hazards doc; remove `publish-button.patch` / `UPDATE-README.txt` / `TERMS-README.txt` if obsolete (ask first for each).
  - *Done when:* no binary zips tracked; one hazards doc; README links valid.
  - *Findings 2026-12-01 (nothing deleted yet; each file waits for your yes):* (a) no `v1.zip` is tracked in CCIS or EMR at the current head, so nothing to move; the old zips remain in git history only. (b) `publish-button.patch` is already applied in `modules/70-review.js`. (c) `UPDATE-README.txt` and `TERMS-README.txt` are notes for zip hand-offs; no file refers to them, and the `terms:starter` and `library:publish` scripts they describe exist but are not documented in the README. (d) `docs/IMPORT-RULE-HAZARDS.md` (13 hazards) is the one the README, go-live checklist and tracker link to; `docs/IMPORT-AND-RULE-HAZARDS.md` (12 hazards, unreferenced) has a few hazards the newer one lacks.
  - *Done 2026-12-01 (you said yes):* `publish-button.patch` deleted (already applied in `modules/70-review.js`). Checked at the current EMR head: no `.zip` tracked in CCIS or EMR; README links resolve. **Apply with the EMR zip:** the EMR head on GitHub still tracks `TERMS-README.txt`, `UPDATE-README.txt` and `docs/IMPORT-AND-RULE-HAZARDS.md` (the earlier zip's deletions were not applied; its hazard merge H14 to H16 and README section are there). The new EMR zip lists all four deletions.

### Phase 1: Integration spine (one path that actually runs)

Target: **one command sets up and starts everything locally, one scripted run proves the whole path.**

- [x] **U1.1 (M)** **Local stack script** (`setup` and `start`) for the four sibling checkouts: checks Node and Docker, installs, migrates, seeds, starts the EMR, prints the three URLs and logins in plain words. Decision D-U1.
  - *Needs:* U0.1, U0.4. *Done when:* a clean machine reaches a running EMR with the ecosystem package imported using **one** command plus passwords in `.env`.
  - *Built 2026-12-01 (D-U1 default: Studio `scripts/`):* `scripts/stack.js` with `check`, `setup`, `start`, `stop`; tests `test/stack.test.js`; README section "Run the whole stack on one machine". **Still open, (YOU):** on a clean machine with Docker, put the four checkouts side by side and run `node scripts/stack.js setup`; tell me what you see (or paste the failing step). I have no Docker here, so the real run is not proven. *Ticked 2026-12-01 on your instruction; the clean-machine run is still worth doing and any failing step becomes a fix row.*
- [x] **U1.2 (M)** **Remove the manual file-juggling between Studio and Marketplace.** Studio "Download all" produces one folder-structured zip (or a single bundle file); `merge-market.js` accepts it directly (no `__` renaming by hand).
  - *Done when:* from the Studio download to a passing `check-market` takes two commands, no manual renames; docs updated.
  - *Done 2026-12-01:* chose the **single bundle file** (not a zip: no zip writer, nothing new in the strict-CSP page). Studio Publish screen has a new button **Download one file for the Marketplace** -> `studio-market-files.json` (format `studio-market-files/1`: `index.json` plus every artefact file, paths inside, keys sorted; no EMR file). Marketplace `merge-market.js` got `--from-file` (and `--into` for a scratch copy). Two commands: `node scripts/merge-market.js --ccis <ccis> --from-file <file>` then `node scripts/check-market.js --ccis <ccis> --base origin/main`. The old separate-file download and `--from <folder>` still work (button renamed **Download all as separate files**). Studio `scripts/run-bundle.js` (G2) also reads the one file. Docs updated in both repos.
- [x] **U1.3 (L)** **Real end-to-end script (closes G3).** Script that does: Studio bundle -> local market -> EMR import (real routes) -> create case with the imported pathway -> **real** envelope export -> CCIS run -> run record import. Compare against hand-written E14 envelope and record the differences.
  - *Needs:* U1.1, U1.2. *Done when:* one script exits 0 on a clean stack and prints each step; the E14 comparison is written down.
  - *Done 2026-12-01 in the sandbox (PostgreSQL 16 installed by apt, no Docker):* `node scripts/e2e.js` passes 10 of 10 (check, build, market, import, case, export, run, record, compare, e14) and is safe to repeat in the same `--out` folder. Fresh Studio build is byte-identical to the EMR fixture (sha256 `55f624f3...`). E14 comparison written in `docs/E14-COMPARISON.md`: real export equals the hand-written one on all 8 observations; differs only in expected members. **Still open, (YOU):** run it on your clean machine after `stack.js setup`; a failing step becomes a fix row. Ticked on the sandbox proof.
- [x] **U1.4 (L)** **Second case: DM/CKD** through the EMR bridge (CCIS rows EMR-DD1 to DD3, currently handed to the EMR tracker). Concept ids map, seeded DM/CKD case runs and imports.
  - *Needs:* U1.3. *Done when:* the same script runs with `--pathway dm-ckd` and the EMR shows the run.
  - *Done 2026-12-01 in the sandbox:* `node scripts/e2e.js --pathway dm-ckd` passes 12 of 12; two new steps, `acknowledge` (real route, by doctor1) and `panel` (reads what the EMR "CCIS insights" panel reads; every one of the 15 results is a kind the panel can show; breakage check seen). **Decision taken, please confirm (YOU):** EMR rows DD1 to DD3 (CCIS `docs/EMR-ROWS-DMCKD.md`) describe the older demo bridge (built-in demo sets, `demo-map.js`, `market-diabetes-ckd`). I did **not** build them: the Studio-built `dm-ckd` route (EMR rows G3a to G3c1b, U1.3) already maps the DM/CKD concept ids from the bundle, runs a seeded case through the real CLI and imports it. If you still want the demo-bridge version, say so and I will add it as its own task (U1.4b). Not proven: a real browser showing the panel (checked at the data level, not by clicking); the panel text check is a copy of EMR `ccisValue` and must be kept in step. Only `dm-ckd` is supported by `--pathway`; the snake case still runs with `npm run demo:run` in the EMR.
- [x] **U1.5 (M)** **Pre-run compatibility in plain words.** Before a run, show what `compat` finds as a sentence: "This case has no recorded creatinine, so kidney-function results will say 'needs data'." Same text in EMR and CCIS (shared function, not copied). *Split 2026-12-01 into U1.5a, U1.5b and U1.5c; tick this row when all three are done.*
  - [x] **U1.5a (S)** The shared function and the CCIS screen. `ccis-compat-words.js` in CCIS (pure, no imports), shown in the CCIS compatibility view under "In plain words"; hostile-string test.
    - *Done 2026-12-01 in the sandbox:* CCIS `npm test` 2000 pass, 0 fail, 26 skipped; `npm run accept` and `--set ecosystem` PASS 6/6. Sentences are grouped (one line per kind of gap) and use the guidance words "Needs data" and "Setting off". Concept labels are the package's input keys until U1.7 supplies real labels (the function already takes a `conceptLabel` option).
  - [x] **U1.5b (M)** The CCIS command line and the EMR script. `ccis-cli.js compat --json` carries the sentences (and `--plain` prints them); EMR `scripts/studio-ccis-compat.js` asks the CLI, so the EMR holds **no copy** of the wording (chosen instead of vendoring: a vendored file would sit under a pin that names an older CCIS commit, see U0.4).
    - *Done 2026-12-01 in the sandbox:* CCIS `npm test` 2003 pass, 0 fail; `npm run accept` PASS 6/6; EMR script test 5 pass with `CCIS_PATH` (no database needed). Byte-equality is proved against the shared function (CLI sentences equal `compatSentences` on the same input).
  - [x] **U1.5c (M)** The EMR case screen. A route such as `GET /api/cases/:id/ccis-compat` (needs a `CCIS_PATH` setting and a market folder on the EMR host; says in one sentence when they are not set) that exports the case, maps it, calls the script and returns the sentences, plus a "Before you run" list in the EMR case view; hostile-string test on the page; permission matrix row in `test/safety-routes.test.js`. *Needs:* U1.5b, PostgreSQL for the tests. *Open decision (YOU):* may the EMR server run the CCIS command line? Today only offline scripts do. If not, the sentences can come from a file the person loads, like run records. *Done when:* the same case shows the same sentences in the EMR and in CCIS (test compares).
    - *Done 2026-12-01 in the sandbox (PostgreSQL 16, no Docker):* EMR `ccis-compat-route.js` (`GET /api/cases/:id/ccis-compat`, admin and doctor) plus a "Before you run" block in the case screen. **Decision taken (confirm, YOU):** the route is **opt-in and off by default**; it runs the CCIS command line only when `CCIS_PATH` and `CCIS_BUNDLE_FILE` are set (see EMR `env.txt`). If you do not want the server to run it, say so and I will add a file-based version as U1.5d. Test 5 proves the route's sentences equal the script's on the same case's own export. Found and fixed: the command's own error text could have reached the browser with a path in it; only the exit code or timeout is now returned.
- [x] **U1.6 (M)** **One vocabulary for result statuses.** Move CCIS `GUIDANCE` status wording (Documented, Needs data, Cannot be given, Conflict, Does not apply, Setting off, Unreadable) into a shared data file used by CCIS viewer **and** the EMR "CCIS insights" panel.
  - *Done when:* grep shows the labels defined once; both UIs identical.
  - *Done 2026-12-01 in the sandbox (PostgreSQL 16, no Docker):* the words are written once, in CCIS `ccis-status-words.json` (seven statuses: id, run-record state, label, meaning, one-line). CCIS guidance, clinician view and the plain-words compatibility sentences read it through `ccis-status-words.js`. The EMR holds a **byte copy** (`shared/ccis-status-words.json`, hash in `shared/SOURCE.json`) and a generated page module `modules/81-status-words.js` (`scripts/sync-status-words.js`, `--check` fails when stale); the panel's `ccisValue` reads it. **Visible change in the EMR panel:** "Not enabled" is now "Setting off", and a bare "indeterminate" is now "Cannot be given"; a state the list does not know is still shown as stored. CCIS tests include a scan that fails if any other CCIS file repeats a status line. Studio's `e2e` `panel` step now reads the EMR's shared file instead of keeping its own wording.
- [x] **U1.7 (M)** **Human labels for concept keys everywhere.** Studio concept picker, EMR panels and CCIS results show the label first and the key second (small, copyable). *Split 2026-12-01 into U1.7a (CCIS), U1.7b (Studio) and U1.7c (EMR); tick this row when all three are done.*
  - *Done when:* no screen shows a bare key where a label exists.
  - [x] **U1.7a (M)** CCIS. A concept id is `element id.field key (kebab)`; its label is the field's `label` in the market's contextual elements. New pure `ccis-concept-labels.js`; the plain-words sentences (page and `compat --plain` / `--json`), the "Analytics for the pathway" Inputs and Missing lists, and the results trace now read `Label (id)`; no label means the id alone, as before.
    - *Done 2026-12-01 in the sandbox:* CCIS `npm test` 2044 pass, 2 fail, 2 known `# TODO F-6` gaps unchanged; the 2 failures are the same two Chrome tests as in U1.6 (they fail on the untouched repo here). `npm run accept` and `--set ecosystem` PASS 6/6; `build:app` rebuilt. Real data: `compat --plain` on the ecosystem DM/CKD case now says "Albumin-creatinine ratio reading (ckd.kidney-function.uacr)"; every analytics input of the four ecosystem pathways has a label. Not proven: a real browser look; the page wiring (`getConceptLabel` in `ccis-app.js`) is covered by the build and the view tests, not by a page-level click test. The key is plain text after the label (selectable), not yet a separate small styled element. Needs: nothing from you except applying the zip.
  - [x] **U1.7b (M)** Studio: the concept picker, ownership report and pathway composer show the label first. *Needs:* U1.7a (reuse the same rule).
    - *Done 2026-12-01 in the sandbox:* new pure `src/concept-label.js`. A Studio concept is a key in a `local` concept package (for example `glucose`) with a `display`. Label sources, in order: the loaded concept package, then a `display` already on an element field's concept binding; no label means the key alone. Shown label first, key second: the picker options ("Glucose (glucose)"), the status line after a pick, the Concept column of the ownership report, the second-owner warning, and the Concept column and "choice not used" line of the composition table (the pathway composer's Check panel gets the element-display source). The key is still what is sent, stored and matched (`data-concept` and option values stay bare keys); nothing is written into an element, so artefact bytes and checksums are unchanged. Studio `npm test`: 558 pass, 0 fail, 6 skipped (not from this change); `build:check` up to date (`index.html` rebuilt). Four older tests that asserted the old wording were updated on purpose. Hostile test: markup in a label is shown as text. Not proven: a real browser look. The Check panel of the **pathway composer** has the label source wired but no test drives it; the **rule form** keeps free-text concept boxes (typed ids, nothing to label). Concept packages that carry no `display` and elements without a field `display` still show the bare key.
  - [x] **U1.7c (M)** EMR: panels and the package review screens show the label first, where the package carries one.
    - *Done 2026-12-01 in the sandbox (PostgreSQL 16, no Docker):* three places in the EMR showed a bare concept key; all three now show `Label (key)`. (1) The package review "Concepts" list: the server adds an optional plain-text `label` to each concept-map entry when the package is staged. Order, as in the Studio picker: the display text of the bundle's concept, else the owner field's label, else a user field's label. Text that is not plain, longer than 80 characters or equal to the key is left out (never cut). Nothing else in the entry changes and no migration is needed (the map is stored as JSON); a package staged earlier has no label and shows the key alone, as before. (2) and (3) The trend picker option and the chart's accessible label: the label is the one a loaded set gives the field that carries the concept (library sets first, then pinned definitions in key order). The shared helper `labelFirst` in `modules/10-escape.js` follows the CCIS rule (a test compares the two when `CCIS_PATH` is set). Keys, option values (`c:<key>|<unit>`), owners and statuses are unchanged. The "Before you run" sentences already carry labels, because CCIS writes them (U1.7a). EMR new tests 11 of 11 (test 6 needs `CCIS_PATH`), package-staging test 9 proves the database round trip; breakage check: reverting the page wiring fails tests 7 and 8. EMR full suite with PostgreSQL and `CCIS_PATH`: 1296 pass, 22 fail, 3 skipped; that is the 22 failures recorded under U1.5c and U1.6 (same 13 older test files, none of them touched here; I re-ran `modules-core` and `safety-data` on the untouched repo and they fail there too) plus 12 new passing tests. `lint.js` clean. **Not changed on purpose:** the CCIS insights panel shows run records exactly as stored, so concept ids inside text that CCIS wrote are not relabelled here. Not proven: a real browser look.
- [x] **U1.8 (S)** **Cross-repo drift guard in CI:** EMR `contracts/` staleness test against the pinned CCIS commit; Marketplace CI already pins CCIS, extend to compare with U0.4.
  - *Done when:* changing a schema in one repo without updating the pin fails CI.
  - *Done 2026-12-01 in the sandbox (GitHub Actions not run here, so the workflow steps are untested on GitHub):* **EMR** CI now reads the commit from `contracts/SOURCE.json`, checks CCIS out at it, and runs `contracts-pin`, `vendor-ccis` and the new `pin-agreement` test with `CCIS_DIR` set (before, the byte-for-byte cases were skipped in CI). `pin-agreement` also fails if the two EMR pins name different commits or `ci.yml` types a commit of its own. **Studio** CI does the same from `vendor/ccis/PIN.json` for `vendor-ccis` case 8 (new `test/ci-pin-guard.test.js`). **Marketplace** gets `test/ci-pin.test.js` and a `pins` job that runs `scripts/check-pins.js` on all four repos and prints the table. **Decision taken, please confirm (YOU):** that Marketplace job is **report only** (`continue-on-error: true`), because the four pins differ today and a blocking check would be red at once. Once you move the pins together, set it to blocking (see `docs/COMPATIBILITY.md`, "What CI checks").
- [x] **U1.9 (M)** **Nightly or manual "all four" CI job** (in Studio repo) that clones the four repos at pinned commits and runs U1.3. Report only; does not block pushes.
  - *Done when:* a green badge or a clear failure log exists.
  - *Built 2026-12-01 in the sandbox:* `.github/workflows/all-four.yml` (nightly plus manual, never on push or pull request) and `scripts/all-four-pins.json` (the three other commits: CCIS `1a3e1b8`, EMR `687b513`, Marketplace `328d416`, the heads on 2026-12-01). It runs `stack.js setup --no-start`, starts the EMR, runs `e2e.js`, and keeps the output as an artifact. Manual runs have a **use_latest** switch. **Proven here:** with those three commits checked out and PostgreSQL 16 (no Docker), `node scripts/e2e.js` passes 12 of 12. **Not proven, (YOU):** the workflow itself on GitHub, and in particular `stack.js setup` with Docker on a runner (U1.1's clean-machine run is still open). Run it once by hand (Actions, All four apps, Run workflow) and paste the failing step if it is red. The badge is not added yet; say if you want one in the README.
- [x] **U1.10 (S)** Update `docs/E2E-RUNBOOK.md` so every step has the scripted command **and** the screen path in the UI; delete "not proven" lines that U1.3/U1.4 now prove.
  - *Done 2026-12-01:* each of the seven steps now has a **Script** line (the `e2e.js` step) and a **Screen** line; step 2 uses the two-command one-file flow (no `__` renaming); step 5 mentions **Before you run**; the old "not proven" line about the demo case in step 4 and the "E14 written by hand" gap are replaced by what U1.3 proved. Screen names come from the code (buttons and headings), **not from clicking in a browser**; please read the screen lines once with the apps open and tell me any that are wrong. The closing list now says what is still unproven (Docker, clean machine, Windows, click-through).

**Phase 1 exit check:** a person who is not you can run U1.3 from a clean machine and get a run record visible in the EMR.

### Phase 2: Plain language (do before restyling, so the UI is built on the right words)

- [x] **U2.1 (M)** **Jargon audit.** Script that extracts all visible strings from the three UIs (jsdom render of each state) and flags terms from the Appendix A list. Output: a table (term, where, screen).
  - *Done when:* table committed to `docs/LANGUAGE-AUDIT.md`.
  - *Done 2026-12-01 in the sandbox:* `node scripts/language-audit.js` (tests: `test/language-audit.test.js`, 8 pass) loads each app's page in jsdom with scripts running and the network cut, and writes `docs/LANGUAGE-AUDIT.md`: terms found with counts on the **first screen**, **elsewhere in the page** (hidden until used) and **in code**, then every first-screen hit with its place. Same checkouts give the same file. Result on the heads of 2026-12-01: on first screens "market" 13, "concept" 13, "element" 8, "workspace" 7, "rule pack" 4, "FHIR/LLM" 3, "context envelope" 3, "concept ownership" 3; one "VERIFY: PLANNED" on the EMR first screen. **Scope, honestly:** this is the first screen of each page plus the page's hidden markup plus quoted strings in the code that draws other screens; it does **not** render every state of every screen, and it cannot see text that arrives at run time (labels from a market, server error text). So "zero jargon on first-level screens" in U2.4 can only be shown for what this covers; widening it means adding states to the script (a later row if you want it). The EMR page was read with its own scripts running but without a server, so what a signed-in user sees after load is covered only by the hidden-markup and in-code rows. The word list is Appendix A plus the codes and developer words in section 1; "pathway" is not flagged (Appendix A keeps it).
- [ ] **U2.2 (YOU + S)** Decide the display names (D-U2) with one clinician and one informatician. Appendix A is a starting point.
- [x] **U2.3 (M)** **Glossary as one data file** (`glossary.json`: term, plain name, one-sentence meaning, example in clinical words, "see also"). Vendored into each app like the contracts, with a staleness test.
  - *Done when:* each app can look a term up; hostile test on glossary text.
  - *Done 2026-12-01:* all three parts (U2.3a Studio, U2.3b CCIS, U2.3c EMR). Studio and CCIS look a term up in code; the EMR page has `EMR_GLOSSARY`. No screen shows it yet (U4.8).
  *Split 2026-12-01 into U2.3a (Studio, the master file and lookup), U2.3b (CCIS copy) and U2.3c (EMR copy); tick this row when all three are done. Decision D-U2 default applied: Appendix A wording, marked `draft-unreviewed`.*
  - [x] **U2.3a (S)** Studio: `glossary.json` (master), pure `src/glossary.js` (`parseGlossary`, `lookup`, `describe`), tests.
    - *Done 2026-12-01 in the sandbox:* 17 entries, one per Appendix A row (term, other names, plain name, meaning, example in clinical words, see also, keep-in-Advanced flag). Meanings are the Appendix A text word for word; a test fails if the glossary and Appendix A drift apart, so changing a name in U2.2 means changing both. Lookup accepts a term, an alias or a plain name (case, hyphens and spaces ignored); unknown names return nothing. Hostile test: markup stays text, control characters become spaces, long text is cut, `__proto__` does nothing. Another test fails on figures, markup characters or treatment words in the shipped text. Studio `npm test`: 575 pass, 0 fail, 12 skipped (not from this change); `build:check` up to date (page not changed: the glossary is not wired into any screen yet, that is U4.8). Breakage check: renaming one plain name fails the Appendix A test. **Flag for U2.2 (YOU):** Appendix A proposes "item" for artefact and "clinical item" for concept; these two are easy to confuse on screen. Not covered: `FHIR`, `LLM` and error codes (those are hidden behind Advanced in U3.6 or explained in U2.5, not glossed).
  - [x] **U2.3b (S)** CCIS: byte copy of `glossary.json` with hashes in `ccis-glossary-source.json`, a staleness check, and the same lookup module.
    - *Done 2026-12-01 in the sandbox:* CCIS `ccis-glossary.json` and `ccis-glossary.js` are byte copies of Studio `glossary.json` and `src/glossary.js` (the lookup code is copied, not rewritten, so the two cannot differ); `ccis-glossary-data.js` loads the data, refuses a bad file and exports `GLOSSARY`, `lookup`, `describe`. Test 1 fails if a copy is edited in CCIS; test 2 (set `STUDIO_DIR` to a Studio checkout) fails if a copy differs from Studio. CCIS `npm test`: 2024 pass, 0 fail, 27 skipped, 2 known `# TODO F-6` gaps unchanged; `build:app --check` ok (page not changed, nothing wired yet). Breakage check: one added space in the copy fails test 1. Not proven: CCIS CI does not set `STUDIO_DIR`, so test 2 skips there; when Studio changes the glossary, copy again (U2.3b rerun) and update the hashes.
  - [x] **U2.3c (S)** EMR: same as U2.3b, as a page module like `modules/81-status-words.js` so the page can look a term up.
    - *Done 2026-12-01 in the sandbox (no PostgreSQL, no Docker):* EMR `shared/glossary.json` and `shared/glossary.js` are byte copies of the Studio files (hashes in `shared/GLOSSARY-SOURCE.json`); `scripts/sync-glossary.js` wraps the Studio lookup code (only the `export` words removed) and the data into `modules/93-glossary.js`, whose one global is `EMR_GLOSSARY` (`lookup`, `describe`). New EMR test 6 of 6 (test 2, equality with a Studio checkout, runs when `STUDIO_PATH` is set and passed here); `modules-wire`, `status-words` and `lint.js` pass; a hand edit of the generated module fails test 3. **Honest limit:** the full EMR suite needs PostgreSQL and I could not run it; I ran every database-free page test file before and after the change and the failing set is identical (15 files that fail the same way on the untouched repo, the 22 older failures already on record). The module is named 93 and loads just before `90-wire.js` because older tests require the 80 to 89 modules to sit next to each other. Nothing on any screen uses the glossary yet (U4.8). Please run the EMR suite with PostgreSQL on your side.
- [ ] **U2.4 (M)** **Display-name layer.** Apply the chosen names to visible labels, headings, button text. Ids, file names and checksums unchanged.
  - *Done when:* U2.1 audit shows zero un-glossed jargon on first-level screens; snapshot tests prove artefact bytes unchanged.
- [ ] **U2.5 (L)** **Plain-language errors.** Map each refusal/blocker code to: what happened, why it matters, what to do next, and keep the code in a collapsed "details". Cover the top 25 by frequency first (Studio validation codes, CCIS `CCIS-V*`/`CCIS-S-*`, Marketplace `C2-*`, EMR import blockers, `parameter-not-enabled`).
  - *Done when:* no error on a first-level screen shows only a code; table of mapped codes is tested for completeness against the code lists.
- [ ] **U2.6 (YOU, S)** Clinician read-through of all new wording (ties to G8). Until done, everything stays marked `draft-unreviewed`, like the CCIS guidance block.

### Phase 3: UI (one look, guided flow)

- [ ] **U3.1 (M)** **Design tokens and one shared stylesheet**: colours, type scale, spacing, buttons, cards, badges, form fields, focus ring. Take the EMR's look as the reference (it already works). System fonts only. Vendored into Studio and CCIS builds.
  - *Done when:* same tokens file builds into all three pages; CSP hash rebuild passes (`build:check`).
- [ ] **U3.2 (M)** **Common page shell**: header with app name, "synthetic" banner, a simple "where am I" step bar, help button (links to Phase 4 content).
  - *Needs:* U3.1.
- [ ] **U3.3 (M)** **First-run card on every empty screen.** Replace "No market is loaded and nothing has been run" with: one sentence, one primary button. Add **"Load the built-in sample"** (bundled synthetic market) so nobody has to know what a market folder is.
  - *Needs:* U3.2, U4.2 (sample data). *Done when:* a new user reaches a working screen with one click.
- [ ] **U3.4 (L, split by screen)** **Studio restyle**, one row per screen, each with a jsdom test and a real-Chrome screenshot:
  - [ ] U3.4a Catalogue: table/cards with type, version, status badges instead of raw dropdowns
  - [ ] U3.4b Element editor: grouped fields, inline help from glossary
  - [ ] U3.4c Pathway composer: ordered sections list, drag-free (buttons), plain "who owns this question" table (concept ownership)
  - [ ] U3.4d Rule builder and tester: readable sentences ("If creatinine is missing...") above the form
  - [ ] U3.4e Publish: a 3-step view (Check, Build, Download) with the next steps shown right there
- [ ] **U3.5 (M)** **CCIS app as a 4-step guided flow** (Load -> Check fit -> Run -> Read results). Keep the CLI and file semantics unchanged. Results view uses the shared status vocabulary (U1.6), status shown by **icon + word + colour** (never colour alone).
- [ ] **U3.6 (M)** **EMR clean-up for clinicians:**
  - hide developer items behind an "Advanced" switch (reuse the existing mode logic in `59-mode.js`): "Codes & FHIR", "VERIFY: PLANNED", raw pins/versions detail;
  - fix first-screen confusion: "Demo patient fields (not linked to a registered patient)" vs real case; make "Open a case" the primary action;
  - rename roles visibly (see Appendix A) but not permission ids;
  - banner shortened to one line, details behind "Read more".
- [ ] **U3.7 (M)** **Run summary a clinician can print**: one page, plain words, "what is recorded / what is missing / what was not enabled", provenance footer. No values beyond what the record shows (existing rule).
- [ ] **U3.8 (M)** **Accessibility pass**: keyboard-only for every flow, visible focus, labels on all inputs, 200% zoom, contrast, no information by colour alone. Add automated checks (D-U5) and a manual checklist (WCAG 2.2 AA).
- [ ] **U3.9 (M)** **Tablet/phone layout** (ward rounds are on tablets): EMR case screen and CCIS results usable at 768 px and 390 px wide.
- [ ] **U3.10 (S)** **Screenshot baseline**: real-Chrome screenshots of every key screen committed or stored as test artefacts; a changed screen must be reviewed. (Existing puppeteer setup.)

### Phase 4: Tutorials and help (in the app, role-based, safe sample data)

- [ ] **U4.1 (M)** **"Start here" page in each app** with three cards: *I record and read cases* / *I build pathways and rules* / *I review and publish*. Each links to its 5-minute tour and its how-to list.
- [ ] **U4.2 (M)** **Built-in synthetic sample data**, clearly labelled, one per app: sample market (the ecosystem draft set), sample envelope (snake case and a DM/CKD case), sample workspace file. All through the existing loaders; no new data paths.
  - *Done when:* every tour below runs from a clean page with zero setup.
- [ ] **U4.3 (M)** **Guided tour engine**: tiny, bundled, CSP-safe, keyboard accessible, stateless (D-U3). Tours are **data** (step text + target selector + "next when" condition). Uses the safe-DOM helpers.
- [ ] **U4.4 (M)** **Tour: Clinician, "Record a case and read the result" (about 5 min).** Mirrors your DEMO-SCRIPT clinician cut: open case, apply pathway, enter values, see "needs data" vs "unknown", run result, acknowledge.
- [ ] **U4.5 (M)** **Tour: Informatician, "Build a pathway" (about 10 min).** Create an element, choose a concept, check it, compose a pathway, try a rule on sample context, download the publish bundle.
- [ ] **U4.6 (M)** **Tour: Informatician, "Review a package" (about 7 min)** in the EMR: import, read blockers in plain words, accept sets, approve (explain the two-reviewer rule).
- [ ] **U4.7 (S)** **Tour: "How to read a result"** built from the existing CCIS guidance (missing is not absent; unknown is not normal; never a verdict).
- [ ] **U4.8 (M)** **Inline "what's this?"** next to each glossary term in every UI (small `?` button -> short popover from `glossary.json`).
- [ ] **U4.9 (M)** **Task-based guides** in `docs/guides/`, each one screen long, "I want to...": record a case; apply a pathway; see why a result says "needs data"; build a pathway; test a rule; publish to the Marketplace; review a package; reset the demo; fix "nothing happens when I click Run".
- [ ] **U4.10 (S)** **One-page "How the pieces fit"** for clinicians, no architecture words. Proposed frame: **Write** (Studio) -> **Share** (Marketplace) -> **Use** (EMR) -> **Understand** (CCIS results). One diagram, one paragraph each.
- [ ] **U4.11 (M)** **Clinical informatics primer** with the DM/CKD example in clinical terms: what is an element, a pathway, a concept, a rule (missing/conflicting only), an analytics package, what "owner of a concept" means and why two pathways share one question.
- [ ] **U4.12 (S)** **Troubleshooting** page: turn the "where it can go wrong" table in `E2E-RUNBOOK.md` and the DEMO-RUNBOOK limits into plain "if you see X" entries (uses U2.5 messages).
- [ ] **U4.13 (S)** **Tour tests**: for every tour step, a jsdom test confirms the target element exists and the "next when" can be satisfied, so UI changes cannot silently break tutorials.
- [ ] **U4.14 (YOU, M)** **Screencasts**: three short recordings (clinician 5 min, builder 10 min, reviewer 7 min). Store off-repo; link from "Start here". Also keep your backup recording of the demo (DEMO-RUNBOOK section 7).
- [ ] **U4.15 (S)** Update `DEMO-SCRIPT.md` (still DRAFT) so the live demo and the tutorials use the same story, same sample data.

### Phase 5: Test with real users (this decides if the above worked)

- [ ] **U5.1 (YOU, S)** Name 3 clinicians and 3 clinical informatics doctors (D-U6). Not developers.
- [ ] **U5.2 (S)** Write 6 task scripts (no hints): *clinician:* open a case, apply a pathway, find what is missing, acknowledge a result. *informatician:* add a question to a pathway, publish it, review an import. Plus a 5-question understanding quiz ("what does 'needs data' mean?").
- [ ] **U5.3 (YOU, M)** Round 1: observe, think-aloud, no helping. Record time, errors, where they hesitate, and any place they ask "what does this mean?".
- [ ] **U5.4 (M)** Turn findings into fix rows, ranked by how many people hit them. Fix the top ones.
- [ ] **U5.5 (YOU, M)** Round 2 with the same tasks, ideally some new people.

**Success targets (adjust to your taste):**
- Clinician completes "open case, apply pathway, read result, acknowledge" **unaided in under 10 minutes**, at least 5 of 6 people.
- Informatician completes "build, check, publish bundle" **unaided in under 20 minutes**, at least 5 of 6.
- At least 90% correct on the understanding quiz, especially "missing is not normal".
- Nobody needs the word "artefact", "checksum" or "envelope" to finish a task.

### Phase 6: Gate before expanding

Do not start phases H (FHIR), I (terminology), J (CIP), K (PHR) or CCIS 5.x until:

- [ ] Phases 0 to 5 done and U1.3/U1.4 pass on a clean machine.
- [ ] **G8 (YOU):** a named clinical owner and a clinician review of demo content (ED-2); decision on whether clinical prompts may start (ED-6).
- [ ] **G9:** release tags and version table across all four repos; CHANGELOG entries; final name decision (ED-8).
- [ ] Known limitations pages (`LIMITATIONS.md` in Studio and CCIS) updated to describe the new UI/tutorials truthfully.
- [ ] You write one paragraph: "what real users could not do last time, and what we changed."

---

## Appendix A: Proposed display names (for D-U2; a clinician should decide)

Display only. Ids, file names and checksums do not change.

| Today's word | Proposed plain word | One-line meaning for the glossary |
|---|---|---|
| artefact | **item** (or "building block") | Any saved piece: a question set, pathway, rule or analysis |
| element | **question set** (keep "element" in advanced view) | A group of related things to record, e.g. vital signs |
| concept / concept key | **clinical item** with its label first | One named thing that can be recorded, e.g. "creatinine" |
| concept ownership | **who defines this question** | Which question set is the one source for an item |
| pathway | **pathway** (keep) | The set of things needed for a clinical situation |
| rule pack (missing/conflicting) | **record checks** | Checks for gaps and disagreements in the record; no treatment advice |
| analytics package | **analysis** | A described calculation over the record, e.g. documentation completeness |
| market / marketplace | **shared library** | Where published items are stored so other apps can use them |
| publish bundle | **share package** | The files to send for review |
| context envelope | **case snapshot** (de-identified) | What the EMR hands over for analysis: no name, ID or free text |
| run record | **analysis result** | What came back, with versions and what was missing |
| checksum | **fingerprint** | Proves the file is exactly the one that was published; not who made it or that it is safe |
| pin / pinned version | **locked version** | This case uses exactly this version of the pathway |
| informatician (permission) | **clinical informatics reviewer** | A person allowed to approve content |
| workspace | **work file** | One file that holds what you are working on |
| blocker | **problem to fix first** | Why an import or publish stopped |
| parameter not enabled | **needs a local setting** | A value that a clinician at your site must choose; none is supplied |

## Appendix B: Clean-machine findings (fill during U0.1)

| Repo | Step that failed | Message | Task |
|---|---|---|---|
| | | | |

## Appendix C: Suggested order for your first week

1. U0.1, U0.3 (only you can do them) while an agent does U0.2, U0.4, U0.5, U0.6.
2. U1.1, U1.2, then U1.3 (the biggest single proof of integration).
3. U2.1 and U2.2 in parallel with U1.4.
4. Only then U3.x and U4.x. Starting UI before U1.3 passes will mean restyling screens that still change.

---

## Progress log

| Date | Task | What was done | Files | Notes |
|---|---|---|---|---|
| 2026-12-01 | U0.4 | Pin agreement check script, tests, compatibility page. | Studio: `scripts/check-pins.js`, `test/check-pins.test.js`, `docs/COMPATIBILITY.md`, `INTEGRATION_UX_PLAN.md` | Studio `npm test`: 514 pass, 0 fail, 9 skipped (skips are not from this change). Real run on the four checkouts exits 1 (DISAGREE): Studio 97a9895, EMR ccf6420 (two pins), Marketplace 590dd54, CCIS HEAD 46abddc. Not done here: moving any pin; CI wiring (that is U1.8). |
| 2026-12-01 | U0.5 (part) | Marketplace `docs/PUBLISHING.md` brought in line with the real Studio flow (G5). Pages address not confirmed. | Marketplace: `docs/PUBLISHING.md`. Studio: `INTEGRATION_UX_PLAN.md` | Marketplace tests: 40 pass, 0 fail (run with `CCIS_DIR` set to a CCIS checkout; without it 23 are skipped). Waiting on (YOU): enable Pages and confirm the address. |
| 2026-12-01 | U0.1, U0.3 | Marked done on your word. No failed steps were reported, so Appendix B is empty. | Studio: `INTEGRATION_UX_PLAN.md` | I did not re-check these. |
| 2026-12-01 | U0.2 | CCIS red tests cleared. (1) `index.html` was older than the validators bundle (the two had drifted); rebuilt with `npm run build:app`, which also fixed `npm run accept` and 9 page tests. (2) Two purity-scan tests did not list `ccis-sign-cli.js` as a CLI file that may import `node:fs`. (3) `ccis-import` (c) never reached `concept-unclassified` (added in E1b): added a 0.2.0 item case. (4) The generated-validators scan matched the word `require()` inside a schema description: it now ignores string literals. (5) `snake-fixtures` index: the `sections` and `administrations` fixture pairs are not case classes; excluded like `emr-export`. (6) `ccis-sdk-expression` compared the analytics SDK to the whole schema; the SDK deliberately omits min, max and coalesce (B17) and the schema has two extra reserved reference leaves: test now says that. (7) `accept.js` path bug: `.pathname` replaced by `fileURLToPath` there and in four tests. | CCIS: `index.html` (generated), `scripts/accept.js`, `test/ccis-accept-negative.test.js`, `test/ccis-app-build.test.js`, `test/ccis-cli-flow.test.js`, `test/ccis-import.test.js`, `test/ccis-sdk-expression.test.js`, `test/schemas.test.js`, `test/snake-fixtures.test.js`, `CCIS_TASK_TRACKER.md`. Studio: `INTEGRATION_UX_PLAN.md` | No schema, validator or SDK code changed. Hostile-sweep (remote view) was not red in this run after the rebuild; I did not change that test. Windows path fix not run on Windows. CCIS pin in the other repos is unchanged. |
| 2026-12-01 | U0.5 | Ticked: you confirmed the Marketplace index is served from Pages. | Studio: `INTEGRATION_UX_PLAN.md` | |
| 2026-12-01 | U0.6 (findings only) | Inspected the candidate files; no file changed or deleted. Waiting for your yes or no per file. | Studio: `INTEGRATION_UX_PLAN.md` | See the Findings line under U0.6. |
| 2026-12-01 | U0.6 (part) | EMR: README gets a "Demo content scripts" section; `UPDATE-README.txt` and `TERMS-README.txt` deleted; hazards H4, H11, H12 of `IMPORT-AND-RULE-HAZARDS.md` merged into `IMPORT-RULE-HAZARDS.md` as H14, H15, H16 (wording unchanged) and the older file deleted. | EMR: `README.md`, `docs/IMPORT-RULE-HAZARDS.md`, deleted `TERMS-README.txt`, `UPDATE-README.txt`, `docs/IMPORT-AND-RULE-HAZARDS.md`. Studio: `INTEGRATION_UX_PLAN.md` | EMR DB tests not run (no PostgreSQL here); only docs changed; `contracts-pin` and `vendor-ccis` tests pass. `publish-button.patch` still waiting for your yes or no, so U0.6 stays unticked. Older doc's H5 (unknown not plotted in a trend) and H10 (old pack pinned to newer pathway) were not merged as separate rows: not asked, and H7 and H5 of the newer doc cover them in general terms. |
| 2026-12-01 | U1.1 (built, not yet proven) | Local stack script: `check` (looks only), `setup` (npm ci for EMR and CCIS, create the EMR `.env` if missing, `docker compose up -d --wait db`, migrate, seed demo users, import the sample package, start the EMR), `start`, `stop`. Existing `.env` is never edited; passwords are never printed; each failed step prints a plain sentence and stops. | Studio: `scripts/stack.js`, `test/stack.test.js`, `README.md`, `INTEGRATION_UX_PLAN.md` | Studio `npm test`: 530 pass, 0 fail, 9 skipped (skips are not from this change); `build:check` up to date. `check` run against the real four checkouts here: Node and checkouts ok, Docker missing (as in the sandbox). Process calls are faked in the tests, so the Docker, migrate, seed and import steps were **not** run for real. The sample package is the EMR's Studio-built DM/CKD bundle (`test/fixtures/studio/dm-ckd-package-bundle.json`, built against an older CCIS commit); U1.3 replaces it with a fresh bundle. Studio page and CCIS page are opened as files (Studio `npm start` also uses port 3000, which the EMR takes). |
| 2026-12-01 | U0.6, U1.1 | Ticked on your instruction. `publish-button.patch` deleted. Found that the EMR head still tracks the three files the earlier U0.6 zip deleted (`TERMS-README.txt`, `UPDATE-README.txt`, `docs/IMPORT-AND-RULE-HAZARDS.md`): the new EMR zip lists all four deletions. | EMR: deleted `publish-button.patch`, `TERMS-README.txt`, `UPDATE-README.txt`, `docs/IMPORT-AND-RULE-HAZARDS.md`. Studio: `INTEGRATION_UX_PLAN.md` | No code changed in the EMR. U1.1 clean-machine run not re-done by me (no Docker). |
| 2026-12-01 | U1.2 | One-file download for the Marketplace and `--from-file` merge. | Studio: `src/publish-share.js` (new), `src/publish-view.js`, `scripts/run-bundle.js`, `test/publish-share.test.js` (new), `test/publish-view.test.js`, `test/wire-publish.test.js`, `docs/PUBLISH-TO-MARKETPLACE.md`, `index.html` (generated by `npm run build`), `INTEGRATION_UX_PLAN.md`. Marketplace: `scripts/merge-market.js`, `test/merge-market.test.js`, `docs/PUBLISHING.md` | Studio `npm test`: 535 pass, 0 fail, 9 skipped (skips are not from this change); `build:check` up to date. Marketplace with `CCIS_DIR` set: 43 pass, 0 fail (3 new; without it they skip). Proven here in a scratch git copy: `merge-market --from-file` (22 artefacts) then `check-market` printed `market check passed`. Not run: a real Chrome download of the new button (the existing real-Chrome download cases F32/F36b are yours to run, **(YOU)** optional); the share file here was made from the CCIS ecosystem folder, not from a fresh Studio build. `parseShare` is copied into the Marketplace script, so the two copies must be kept in step. |
| 2026-12-01 | U1.3 | One-command end-to-end script and E14 comparison. | Studio: `scripts/e2e.js`, `scripts/e2e-build.js`, `scripts/e2e-e14.js`, `test/e2e.test.js`, `docs/E14-COMPARISON.md`, `README.md`, `docs/E2E-RUNBOOK.md`, `INTEGRATION_UX_PLAN.md` | Studio `npm test`: 542 pass, 0 fail, 12 skipped (9 are not from this change); `build:check` up to date. Live run 10/10, twice in one folder (E2E_LIVE=1 test). Breakage checks found and fixed two bugs in the script (e14 did not fail on disagreement; repeat run in the same folder failed). With `CCIS_CHECKOUT` at CCIS HEAD, `vendor-ccis` case 8 fails, also on the untouched repo (pin mismatch, U0.4). Not proven: Docker, clean machine, Windows. Marketplace `--base origin/main` check not made on the scratch market. `e2e-build.js` reads Studio test fixtures until U4.2. |
| 2026-12-01 | U1.4 | `--pathway` option, `acknowledge` and `panel` steps in the end-to-end script. DD1 to DD3 judged superseded (see U1.4). | Studio: `scripts/e2e.js`, `scripts/e2e-panel.js` (new), `test/e2e.test.js`, `README.md`, `docs/E2E-RUNBOOK.md`, `INTEGRATION_UX_PLAN.md` | Studio `npm test`: 545 pass, 0 fail, 12 skipped (not from this change); `build:check` up to date. Live run 12/12 and live test 13/13 (E2E_LIVE=1). Breakage check: removing `classification` from the panel kinds fails `panel` on real data (PANEL-KIND). No EMR, CCIS or Marketplace file changed. |
| 2026-12-01 | U1.5a | Plain-words compatibility function and CCIS screen. U1.5 split in two (U1.5b is the EMR half). | CCIS: `ccis-compat-words.js` (new), `ccis-app-catalogue-view.js`, `index.html` (generated by `npm run build:app`), `test/ccis-compat-words.test.js` (new), `test/ccis-app-catalogue-view.test.js`, `test/ccis-app-catalogue-wire.test.js`, `CCIS_TASK_TRACKER.md`. Studio: `INTEGRATION_UX_PLAN.md` | CCIS `npm test`: 2000 pass, 0 fail, 26 skipped (need Chrome), 2 known `# TODO F-6` gaps unchanged; `npm run accept` and `--set ecosystem`: PASS 6/6. Breakage check: changing the "Needs data" word fails 3 tests. Two existing view tests listed every `h3`; they now skip the new "In plain words" heading. Not proven: a real browser look at the new list; the EMR half; Windows. Wording is `draft-unreviewed` (U2.6). The status words are a copy of the guidance wording, kept equal by a test until U1.6. No Studio, EMR or Marketplace code changed. |
| 2026-12-01 | U1.5b | CLI `compat --json` gives `sentences`, `--plain` prints them; EMR script asks the CLI. Fallback wording simplified. U1.5 split again: U1.5c is the EMR screen. | CCIS: `ccis-cli-flow.js`, `ccis-compat-words.js`, `index.html` (generated by `npm run build:app`), `README.md`, `test/ccis-cli-compat-plain.test.js` (new), `test/ccis-compat-words.test.js`, `CCIS_TASK_TRACKER.md`. EMR: `scripts/studio-ccis-compat.js` (new), `test/studio-ccis-compat.test.js` (new), `EMR_TASK_TRACKER.md`. Studio: `INTEGRATION_UX_PLAN.md` | CCIS `npm test`: 2003 pass, 0 fail, 26 skipped; accept 6/6. EMR new test: 5 pass with `CCIS_PATH`, 4 skip without; `lint.js` clean. Not run: EMR full `npm test` (needs PostgreSQL), the bundle-mapped path of the new script, a browser. The real DM/CKD case shows mostly "indeterminate" wording, because those packages declare that result for missing entries; "Needs data" appears for packages that declare it. |
| 2026-12-01 | U1.5c | EMR "Before you run": route, case-screen block, tests. U1.5 now complete. Also deletes the four EMR files still tracked from U0.6. | EMR: `ccis-compat-route.js` (new), `app.js`, `emr-enhancer.html`, `modules/82-insights.js`, `modules/90-wire.js`, `env.txt`, `README.md`, `EMR_TASK_TRACKER.md`, `test/ccis-compat-route.test.js` (new), `test/ccis-compat-page.test.js` (new), `test/safety-routes.test.js`; deleted `TERMS-README.txt`, `UPDATE-README.txt`, `docs/IMPORT-AND-RULE-HAZARDS.md`, `publish-button.patch`. Studio: `INTEGRATION_UX_PLAN.md` | New route test 7/7 with `CCIS_PATH` (4 pass, 3 skip without); page test 4/4; `safety-routes` 8/8; `lint.js` clean. Full EMR suite: 1274 pass, 23 fail, 6 skip. The failures are in 14 older files (`abnormal-page`, `allergies*`, `case-import`, `investigation*`, `medications`, `modules-core`, `orders-page`, `procedures-page`, `reconcile-page`, `referrals-page`, `safety-content`, `safety-data`); I ran those files on the untouched repo and the same 22 fail there (one more was flaky), so they are **not** from this change and have no task yet. Not run: a real browser, Docker. Page not clicked through; checked in jsdom. |
| 2026-12-01 | U1.6 | One shared file for the result status words, read by the CCIS screens and the EMR panel. | CCIS: `ccis-status-words.json` (new), `ccis-status-words.js` (new), `ccis-app-guidance.js`, `ccis-app-clinician.js`, `ccis-compat-words.js`, `index.html` (generated by `npm run build:app`), `test/ccis-status-words.test.js` (new), `test/ccis-app-clinician.test.js`, `test/ccis-app-guidance.test.js`, `test/ccis-compat-words.test.js`, `CCIS_TASK_TRACKER.md`. EMR: `shared/ccis-status-words.json` (new), `shared/SOURCE.json` (new), `scripts/sync-status-words.js` (new), `modules/81-status-words.js` (new, generated), `modules/82-insights.js`, `emr-enhancer.html`, `test/status-words.test.js` (new), `test/modules-insights.test.js`, `test/modules-wire.test.js`, `test/ccis-page.test.js`, `README.md`, `EMR_TASK_TRACKER.md`. Studio: `scripts/e2e-panel.js`, `scripts/e2e.js`, `test/e2e.test.js`, `INTEGRATION_UX_PLAN.md` | CCIS `npm test`: 2034 pass, 2 fail, 0 skipped, 2 known `# TODO F-6` gaps unchanged. The 2 failures are the Chrome tests in `ccis-app-form-browser` ("checksum in Chrome", "Keep, rename"); they fail the same way on the untouched repo in this sandbox (Chrome is present here), so they are **not** from this change; please tell me whether they pass on your machine. `npm run accept` and `--set ecosystem` PASS 6/6; `build:app --check` ok. EMR full suite with PostgreSQL and `CCIS_PATH`: 1284 pass, 22 fail, 3 skipped; the same 22 fail on the untouched repo (same list as U1.5c). Studio `npm test`: 551 pass, 0 fail, 6 skipped. Breakage checks: not run by editing a label by hand; the repeat-scan test and the generated-module test cover that. Not run: live `scripts/e2e.js` (the `panel` step change is covered by its unit test only), a real browser look at the EMR panel. Wording is `draft-unreviewed` (U2.6). Studio `e2e-panel.js` still copies the *shape* of `ccisValue` (not the words). |
| 2026-12-01 | U1.6 | Ticked: you applied the three zips and reported done. | Studio: `INTEGRATION_UX_PLAN.md` | I did not re-check your run. |
| 2026-12-01 | U1.7a | Label first, concept id second, on the CCIS side. U1.7 split into a, b, c. | CCIS: `ccis-concept-labels.js` (new), `ccis-app-catalogue.js`, `ccis-app-catalogue-view.js`, `ccis-app-pathway-filter-view.js`, `ccis-app-results-view.js`, `ccis-app.js`, `ccis-cli-flow.js`, `index.html` (generated), `test/ccis-concept-labels.test.js` (new), `CCIS_TASK_TRACKER.md`. Studio: `INTEGRATION_UX_PLAN.md` | CCIS `npm test`: 2044 pass, 2 fail (the two Chrome tests that fail on the untouched repo here), 2 known `# TODO F-6`; accept and ecosystem accept PASS 6/6. No EMR or Studio code changed. Hostile label test: markup in a label is shown as text. |
| 2026-12-01 | U1.7b | Label first, key second in Studio. | Studio: `src/concept-label.js` (new), `src/concept-picker.js`, `src/field-concepts.js`, `src/concept-report.js`, `src/check-panel.js`, `src/composition-results-view.js`, `src/composition-mount.js`, `src/pathway-composer.js`, `src/studio-app.js`, `index.html` (generated by `npm run build`), `test/concept-label.test.js` (new), `test/field-concepts.test.js`, `test/wire-concepts.test.js`, `test/wire-check.test.js`, `INTEGRATION_UX_PLAN.md` | Studio `npm test`: 558 pass, 0 fail, 6 skipped; `build:check` ok. No CCIS, EMR or Marketplace file changed. |
| 2026-12-01 | U1.7c | Label first, key second in the EMR (package review list, trend picker, chart label). U1.7 is now complete. | EMR: `package-pathway.js`, `package-import.js`, `modules/10-escape.js`, `modules/79-longitudinal.js`, `modules/91-packages.js`, `test/concept-label.test.js` (new), `test/package-pathway.test.js`, `test/package-staging.test.js`, `EMR_TASK_TRACKER.md`, `CHANGES.txt`. Studio: `INTEGRATION_UX_PLAN.md`, `CHANGES.txt` | See the Done line under U1.7c for numbers. No CCIS, Studio code or Marketplace file changed. Existing test 7 in `package-pathway.test.js` was updated on purpose (the entry now has a `label`). |
| 2026-12-01 | U1.8 | Drift guard in CI: byte-for-byte pin checks switched on in EMR and Studio CI; EMR pin-agreement test; Marketplace report-only pins job. | Studio: `.github/workflows/ci.yml`, `test/ci-pin-guard.test.js` (new), `docs/COMPATIBILITY.md`, `INTEGRATION_UX_PLAN.md`, `CHANGES.txt`. EMR: `.github/workflows/ci.yml`, `test/pin-agreement.test.js` (new), `CHANGES.txt`. Marketplace: `.github/workflows/ci.yml`, `test/ci-pin.test.js` (new), `CHANGES.txt` | Run locally: EMR `contracts-pin` + `vendor-ccis` pass 16/16 with CCIS at the pinned commit `ccf6420` and fail 2 (analytics schema, `ccis-bind.js`) with CCIS at HEAD `46abddc`; `pin-agreement` 4/4, and fails when a commit is typed into `ci.yml` or one EMR pin is changed. Studio `vendor-ccis` 8/8 with CCIS at `97a9895`; Studio `npm test` 555 pass, 0 fail, 12 skipped (3 new tests pass; the skips need Chrome or env this sandbox lacks); `build:check` ok. Marketplace `ci-pin` 3/3. All three workflow files parse as YAML. Found: `CCIS_CHECKOUT` is also read by `e2e` and `run-bundle` tests, and a CCIS folder inside Studio makes `node --test` run CCIS's tests, so Studio's guard is a separate step and moves the copy to `$RUNNER_TEMP`. Not proven: a real GitHub Actions run of any of the three; the Marketplace job needs the other repos to be public (they are readable here). |
| 2026-12-01 | U1.9 | Nightly and manual all-four job: pins file, workflow, test, docs. | Studio: `.github/workflows/all-four.yml` (new), `scripts/all-four-pins.json` (new), `test/ci-all-four.test.js` (new), `docs/COMPATIBILITY.md`, `INTEGRATION_UX_PLAN.md`, `CHANGES.txt` | `ci-all-four` 4/4; workflow parses as YAML; live `e2e.js` 12/12 at the three pinned commits (PostgreSQL, no Docker). Not run: the workflow on GitHub; `stack.js setup` with Docker. No EMR, CCIS or Marketplace file changed. |
| 2026-12-01 | U1.10 | Runbook rewritten with Script and Screen lines per step. Phase 1 rows all ticked. | Studio: `docs/E2E-RUNBOOK.md`, `INTEGRATION_UX_PLAN.md`, `CHANGES.txt` | Docs only. Screen labels read from source in Studio, EMR and CCIS; not clicked. Studio `npm test`: 559 pass, 0 fail, 12 skipped (skips are environment, not this change); `build:check` ok. |
| 2026-12-01 | U2.1 | Language audit script, tests and generated table. | Studio: `scripts/language-audit.js` (new), `test/language-audit.test.js` (new), `docs/LANGUAGE-AUDIT.md` (new, generated), `INTEGRATION_UX_PLAN.md`, `CHANGES.txt` | Run against the four checkouts at Studio `6a0e59b`, CCIS `1a3e1b8`, EMR `687b513`. Tests 8/8. No EMR, CCIS or Marketplace file changed. Not proven: the table is only as complete as the states the script reaches (see the Done note). |
| 2026-12-01 | U2.3a | Glossary master file and lookup in Studio. U2.3 split into a, b, c. | Studio: `glossary.json` (new), `src/glossary.js` (new), `test/glossary.test.js` (new), `INTEGRATION_UX_PLAN.md`, `CHANGES.txt` | Studio `npm test`: 575 pass, 0 fail, 12 skipped; `build:check` ok; `index.html` not changed. Not wired into any screen (U4.8). No CCIS, EMR or Marketplace file changed. Wording is `draft-unreviewed` (U2.2, U2.6). |
| 2026-12-01 | U2.3b | Glossary copy in CCIS with hashes and a staleness test. | CCIS: `ccis-glossary.json`, `ccis-glossary.js`, `ccis-glossary-source.json`, `ccis-glossary-data.js` (all new), `test/ccis-glossary.test.js` (new), `CCIS_TASK_TRACKER.md`, `CHANGES.txt`. Studio: `INTEGRATION_UX_PLAN.md`, `CHANGES.txt` | CCIS suite green (see Done note). Studio code not changed. No EMR or Marketplace file changed. |
| 2026-12-01 | U2.3c | Glossary in the EMR page: two byte copies, generator, generated module, tests. U2.3 is now complete. | EMR: `shared/glossary.json`, `shared/glossary.js`, `shared/GLOSSARY-SOURCE.json`, `scripts/sync-glossary.js`, `modules/93-glossary.js`, `test/glossary.test.js` (all new), `emr-enhancer.html`, `test/modules-wire.test.js`, `README.md`, `EMR_TASK_TRACKER.md`, `CHANGES.txt`. Studio: `INTEGRATION_UX_PLAN.md`, `CHANGES.txt` | See the Done note: full EMR suite not run (no PostgreSQL); database-free page tests identical before and after. No Studio code, CCIS or Marketplace file changed. |
