# Chunk 5.3a1: node coverage checks, opt-in wiring (written 2026-12-06, docs only; build after owner approval)

_Phase 5. Row 5.3a built `ccis-validator-graph.js` (V5-054, V5-055) and left it unwired. A full wire-up gave the shipped snake pathway 3 warnings and broke 13 exact-diagnostic pins in 12 test files, the market `--check` and `ccis-plain-errors` (a Studio byte copy; D-385). So this row wires the checks **off by default**, the same pattern as `strictOwnership`: no default output changes, no pin breaks. Turning them on by default is row 5.3a2._

**Core rules:** attach `01-core.md` too. Layout and logic only. Pure. Unknown never becomes false or normal. A missing option means the old behaviour, byte for byte.

**Read only (2 files, ranges only):** `ccis-validator.js` lines 600-625 (`validateArtefact` options and the graph-layer call); `ccis-validator-graph.js` (the module, 50 lines).

## Build (2 small edits in `ccis-validator.js`, 1 test, 1 generated file)
1. `validateArtefact(doc, options)`: when `options.nodeCoverage === true` and `kind === 'pathway'`, add `nodeCoverageChecks(first.doc)` to the graph-layer list, after `entryFormChecks`. Import the function only.
2. Do **not** spread `GRAPH_RULES` into `RULES` (that table feeds the plain-errors code guard; it joins in 5.3a2 with the Studio entries).
3. `npm run build:app` (index.html embeds the validator); `--check` must match.
4. Test `test/ccis-validator-graph-option.test.js` (8 cases), through `validateArtefact` on the shipped snake pathway and a hand-edited clone: default run has no V5-054 or V5-055; `nodeCoverage: true` gives exactly the 3 known V5-054 warnings (readTime, result, startTime); a clone with those states routed gives none; a non-pathway kind with the option set gives none; `nodeCoverage: 'yes'` (not `true`) behaves as off; an error elsewhere (V5-001) still reports with the option on; default output byte-identical to the run without the option key; two runs byte-identical.

## Verify
New test once, `test/ccis-validator-graph.test.js`, `test/ccis-validator.test.js`, `test/ccis-validator-semantic.test.js`, `test/ccis-plain-errors.test.js`, `test/ccis-market.test.js`, and `node scripts/build-app.js --check`. All must pass **unedited**. At most 3 breakage checks: ignore the option; accept any truthy value; run it for every kind. Restore.

## Stop rules
If any existing test needs editing, STOP: the option leaked into the default path. No shipped pathway edit, no `RULES` change, no CLI flag, no page change.

## Done when
All pass unedited and `index.html` is rebuilt. Next: 5.3a2 (default on; needs Studio plain-error entries and your decision), or 5.3b.
