// BROWSER APP (rows 3.8, 3.8a, 3.8b.2, 3.8d.2). Prototype. Synthetic data only. Not for clinical use.
// Loads a market folder, imports one envelope against it and chooses a context and pathway; runs nothing yet. Later rows add one small module each.
// The seam exposes counts and booleans only. The loaded market stays in this closure (D-153).

import { conceptLabels } from './ccis-concept-labels.js';
import { checksumOf } from './ccis-compile.js';
import { mountMarketView } from './ccis-app-market-view.js';
import { sampleInfo, libraryItems, caseText } from './ccis-sample.js';
import { mountRemoteView } from './ccis-app-remote-view.js';
import { goodBase } from './ccis-remote.js';
import { makeFetchText } from './ccis-app-fetch.js';
import { mountImportView } from './ccis-app-import-view.js';
import { mountSelectorView } from './ccis-app-selector-view.js';
import { mountCatalogueView } from './ccis-app-catalogue-view.js';
import { mountPathwayFilterView } from './ccis-app-pathway-filter-view.js';
import { mountRunView } from './ccis-app-run-view.js';
import { mountResultsView } from './ccis-app-results-view.js';
import { mountClinicianView } from './ccis-app-clinician-view.js';
import { mountSummaryView } from './ccis-app-summary-view.js';
import { mountExportView } from './ccis-app-export-view.js';
import { runForPage } from './ccis-app-run.js';
import { compatibilityFor, catalogueModel, analyticsForPathway } from './ccis-app-catalogue.js';
import { mountDraftView } from './ccis-app-draft-view.js';
import { draftForPage } from './ccis-app-draft.js';
import { makeAiClient } from './ccis-app-ai.js';
import { DRAFT_TYPES } from './ccis-draft.js';
import { SOURCE_KINDS } from './ccis-sdk-analytics.js';
import { mountFormView } from './ccis-app-form-view.js';
import { mountFormResultsView } from './ccis-app-form-results-view.js';
import { draftFromForm, FORM_TYPES } from './ccis-app-form.js';
import { previewModel } from './ccis-app-preview.js';
import { diffArtefacts } from './ccis-app-diff.js';
import { EPISTEMIC_STATES, SOURCE_CLASSES, TIME_SEMANTICS } from './ccis-sdk-element.js';
import { makeDom } from './ccis-app-dom.js';
import { mountShell } from './ccis-app-shell.js';
import { mountStartHere } from './ccis-app-start-here-view.js';
import { mountTour } from './ccis-tour-panel.js';
import * as tourModel from './ccis-tour-model.js';
import { READ_RESULT_TOUR } from './ccis-app-read-tour.js';
import { mountTermHelp } from './ccis-term-help-panel.js';
import * as termHelpModel from './ccis-term-help-model.js';
import { GLOSSARY, describe as describeTerm } from './ccis-glossary-data.js';
import { TERM_HELP } from './ccis-glossary-help-data.js';
import { START_HERE } from './ccis-app-start-here-data.js';

const app = { marketLoaded: false, entries: 0, runs: 0, refused: false };
const imp = { imported: false, refused: false, accepted: 0, rejected: 0, unmapped: 0, ambiguous: 0 };
const sel = { contextChosen: false, pathwayChosen: false, mismatch: false, ready: false };
const cat = { shown: false, rows: 0, needsData: 0, incompatible: 0, other: 0 };
const pf = { shown: false, rows: 0, visible: 0, filter: 'all' };
const results = { shown: false, state: 'none', groups: 0, items: 0, trace: 0, missing: 0 };
const remote = { available: false, loaded: false, refused: false, source: 'none' };
const exported = { shown: false, verified: false, saved: false };
const drafted = { enabled: false, hasKey: false, ready: false, drafted: false, refused: false, rows: 0 };
const formed = { fields: 1, touched: false, built: false, refused: false, rows: 0, kept: false };
const run = { ready: false, selected: 0, ran: false, failed: false, results: 0, skipped: 0, refused: false };
let market = null;
let exportView = null;
let resultsView = null;
let clinicianView = null;
let summaryView = null;
let runView = null; // declared before any mount: the other views call back at mount
let lastRecord = null; // in this closure only, for row 3.9a; never on window
let lastSkipped = [];
let catalogueView = null; // declared before any mount: the selector calls back at mount
let pathwayFilterView = null;
let selectorView = null;
let importView = null;
// A changed market, import or choice never leaves a stale record.
const refreshRun = () => {
  if (!runView) return;
  lastRecord = null;
  lastSkipped = [];
  resultsView?.reset();
  clinicianView?.reset();
  summaryView?.reset();
  exportView?.reset();
  const result = compatibilityFor({ market, pathwayKey: selectorView?.selectedPathwayKey() ?? null, context: importView?.getContext() ?? null });
  const rows = result.ok === true
    ? catalogueModel(result.result).rows.filter((r) => r.kind === 'analytics-package').map((r) => ({ id: r.id, version: r.version, label: r.label, mayRun: r.mayRun }))
    : [];
  runView.setChoices(rows);
  runView.setReady(rows.length > 0 && importView?.getResult() != null);
};
// E4 (ED-134): the pathway filter reads the market only, never the imported context.
const refreshPathwayFilter = () => {
  if (!pathwayFilterView) return;
  const result = analyticsForPathway({ market, pathwayKey: selectorView?.selectedPathwayKey() ?? null });
  if (result.ok === true) pathwayFilterView.show(result);
  else pathwayFilterView.showSentence(result.sentence);
};
const refreshCatalogue = () => {
  refreshPathwayFilter();
  if (!catalogueView) return;
  const result = compatibilityFor({ market, pathwayKey: selectorView?.selectedPathwayKey() ?? null, context: importView?.getContext() ?? null });
  if (result.ok === true) catalogueView.showResult(result.result);
  else catalogueView.showSentence(result.sentence);
  refreshRun();
};
// The one place in the bundle that uses Blob and URL (D-182): a local file save, no network.
const savePage = ({ filename, text }) => {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  try {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
  } finally {
    URL.revokeObjectURL(url);
  }
  return true;
};
// U3.2b: the page shell (step bar and Help button) first; it only draws into its own two places.
const shellSteps = document.getElementById('shell-steps');
const shellHelp = document.getElementById('shell-help');
if (shellSteps && shellHelp) mountShell({ document, stepsRoot: shellSteps, helpRoot: shellHelp });
// U4.1b, U4.7: the Start here cards. The one tour CCIS has (how to read a result) belongs to the first card; the other two cards say their tour is not ready.
const startRoot = document.getElementById('start-here');
const tour = mountTour({ document, el: makeDom(document).el, model: tourModel });
const TOURS = { 'read-result': READ_RESULT_TOUR };
if (startRoot) mountStartHere({ document, root: startRoot, config: START_HERE, ready: Object.keys(TOURS), onTour: (id) => { if (TOURS[id]) tour.start(TOURS[id]); } });
// U4.8b: a "?" after the section headings that name a glossary term; the views redraw their headings, so the helper watches the page.
const pageRoot = document.querySelector('main');
if (pageRoot) mountTermHelp({ document, el: makeDom(document).el, root: pageRoot, items: TERM_HELP, describe: (name) => describeTerm(GLOSSARY, name), model: termHelpModel });
const status = document.getElementById('status');
const setStatus = (t) => { if (status) status.textContent = t; };
setStatus('Ready. No shared library is loaded and nothing has been run.');

// The run view is mounted first of all: every other view calls back at mount. Its state never sets the status line.
const runRoot = document.getElementById('run');
if (runRoot) {
  runView = mountRunView({
    document,
    root: runRoot,
    onState: (s) => { for (const k of Object.keys(run)) run[k] = s[k]; },
    run: (a) => runForPage({ market, pathwayKey: selectorView?.selectedPathwayKey() ?? null, importResult: importView?.getResult() ?? null, supplied: {}, evaluationTime: a.evaluationTime, runNeedsData: a.runNeedsData, only: a.only }),
    onRun: (record, skipped) => { lastRecord = record; lastSkipped = skipped; resultsView?.show({ ok: true, record, skipped }); clinicianView?.show({ ok: true, record, skipped }); summaryView?.show(record); exportView?.show(record); },
  });
}
const resultsRoot = document.getElementById('results');
if (resultsRoot) {
  resultsView = mountResultsView({
    document,
    root: resultsRoot,
    onState: (s) => { for (const k of Object.keys(results)) results[k] = s[k]; },
    getConceptLabel: (c) => conceptLabels(market)(c),
  });
}
const clinicianRoot = document.getElementById('clinician');
if (clinicianRoot) clinicianView = mountClinicianView({ document, root: clinicianRoot, onState: () => {} });
// U3.7b: the printable summary sits under the clinician reading, so it shows on the same step.
if (clinicianRoot) summaryView = mountSummaryView({ document, root: clinicianRoot, getConceptLabel: (c) => conceptLabels(market)(c) });
const exportRoot = document.getElementById('export');
if (exportRoot) {
  exportView = mountExportView({
    document,
    root: exportRoot,
    onState: (s) => { for (const k of Object.keys(exported)) exported[k] = s[k]; },
    save: savePage,
  });
}

// The catalogue is mounted before the selector and import views: they call refreshCatalogue back (no context or model goes on window).
const compatRoot = document.getElementById('compat');
if (compatRoot) {
  catalogueView = mountCatalogueView({
    document,
    root: compatRoot,
    onState: (s) => { for (const k of Object.keys(cat)) cat[k] = s[k]; },
    getConceptLabel: (c) => conceptLabels(market)(c),
  });
}

const pathFilterRoot = document.getElementById('pathfilter');
if (pathFilterRoot) {
  pathwayFilterView = mountPathwayFilterView({
    document,
    root: pathFilterRoot,
    onState: (s) => { for (const k of Object.keys(pf)) pf[k] = s[k]; },
  });
}

// The selector is mounted next: the market and import callbacks below call it. Its state never sets the status line (D-159).
const selectRoot = document.getElementById('select');
if (selectRoot) {
  selectorView = mountSelectorView({
    document,
    root: selectRoot,
    onState: (s) => {
      for (const k of Object.keys(sel)) sel[k] = s[k];
      refreshCatalogue();
    },
  });
}

const importRoot = document.getElementById('import');
if (importRoot) {
  importView = mountImportView({
    document,
    root: importRoot,
    getMarket: () => market,
    // U3.3b4: the built-in sample case (same DM/CKD set as the sample library) goes through the same importer as a picked file.
    sample: { info: sampleInfo('dm-ckd'), text: () => caseText('dm-ckd') },
    onState: (s) => {
      for (const k of Object.keys(imp)) imp[k] = s[k];
      if (selectorView) selectorView.setImport(s.applied);
      refreshCatalogue();
      setStatus(s.message);
    },
  });
}

// Row 4.1c: the marketplace address is read from this page's own CSP (D-220): `connect-src 'none'` means no address.
const marketBaseFromCsp = () => {
  const m = document.querySelector('meta[http-equiv="Content-Security-Policy"]');
  const hit = m && /(?:^|;)\s*connect-src\s+([^;\s]+)/.exec(m.getAttribute('content') || '');
  return hit && hit[1] !== "'none'" && goodBase(hit[1]) ? hit[1] : undefined;
};
let folderHandle = null;
let remoteHandle = null;
// One market is live at a time: whichever view loads, the other is cleared first (it makes no callback).
const onMarket = (s, from) => {
  if (s.loaded) (from === 'folder' ? remoteHandle : folderHandle)?.reset();
  remote.loaded = s.loaded && from === 'remote';
  remote.refused = s.refused && from === 'remote';
  remote.source = s.loaded ? from : 'none';
  market = s.market ?? null;
  if (importView) importView.reset(); // a report never outlives the market it was checked against; the market message below wins
  if (selectorView) selectorView.setMarket(market); // the selection never outlives its market
  refreshCatalogue();
  app.marketLoaded = s.loaded;
  app.entries = s.entries;
  app.refused = s.refused;
  setStatus(s.message);
};
const root = document.getElementById('market');
// U3.3b3: the built-in sample (DM/CKD) goes through the same loader as a picked folder; the card shows only while no library is loaded.
if (root) folderHandle = mountMarketView({ document, root, onState: (s) => onMarket(s, 'folder'), sample: { info: sampleInfo('dm-ckd'), items: () => libraryItems('dm-ckd') } });
const remoteRoot = document.getElementById('remote');
if (remoteRoot) {
  const base = marketBaseFromCsp();
  remote.available = base !== undefined && typeof window.fetch === 'function';
  remoteHandle = mountRemoteView({ document, root: remoteRoot, base, fetchText: remote.available ? makeFetchText(window.fetch.bind(window)) : undefined, onState: (s) => onMarket(s, 'remote') });
}

// Row 4.3b.2: the AI draft view. Off by default. The key passes through this closure only and is never kept; the page keeps no draft.
// In the committed page the CSP blocks the request (connect-src 'none'); only a build with --ai-origin can reach the model.
const draftRoot = document.getElementById('draft');
if (draftRoot) {
  const client = typeof window.fetch === 'function' ? makeAiClient(window.fetch.bind(window)) : undefined;
  mountDraftView({
    document,
    root: draftRoot,
    onState: (s) => { for (const k of Object.keys(drafted)) drafted[k] = s[k]; },
    types: DRAFT_TYPES,
    kinds: SOURCE_KINDS,
    draft: (a) => draftForPage({ ...a, client }),
  });
}

// Row 4.4d: the form view and its results. The kept previous version is one string in this closure: never stored, lost on reload.
const formRoot = document.getElementById('form');
if (formRoot) {
  const { el } = makeDom(document);
  const formBox = el('div');
  const resultsBox = el('div');
  const keep = el('button', 'Keep this version for comparison');
  const forget = el('button', 'Forget kept version');
  keep.type = 'button';
  forget.type = 'button';
  let keptCanonical = null;
  let current = null;
  const refusedDraft = { ok: false, sdk: { code: 'page', path: '', sentence: 'The form could not be processed.' } };
  const show = () => {
    formed.kept = keptCanonical !== null;
    if (!current) return;
    try {
      const { draft } = current;
      const preview = draft.ok ? previewModel(draft.spec) : null;
      const diff = draft.ok && keptCanonical !== null ? diffArtefacts(keptCanonical, draft.canonical) : null;
      formResults.show({ draft, preview, diff });
    } catch {
      formResults.show({ draft: refusedDraft });
    }
  };
  const formResults = mountFormResultsView({
    document,
    root: resultsBox,
    onState: (s) => { formed.built = s.shown && !s.refused; formed.refused = s.refused; formed.rows = s.rows; },
  });
  keep.addEventListener('click', () => { if (current && current.draft.ok) { keptCanonical = current.draft.canonical; show(); } });
  forget.addEventListener('click', () => { keptCanonical = null; show(); });
  formRoot.append(formBox, el('p', 'A kept version lives in this page only and is lost on reload.', 'muted'), keep, forget, resultsBox);
  mountFormView({
    document,
    root: formBox,
    types: FORM_TYPES,
    lists: { epistemic: EPISTEMIC_STATES, sourceClasses: SOURCE_CLASSES, timeSemantics: TIME_SEMANTICS },
    onState: (s) => { formed.fields = s.fields; formed.touched = s.touched; },
    onForm: (form) => {
      try { current = { draft: draftFromForm(form) }; } catch { current = { draft: refusedDraft }; }
      show();
    },
  });
}

window.ccisApp = {
  state: () => ({ ...app }),
  importState: () => ({ ...imp }),
  remoteState: () => ({ ...remote }),
  selectorState: () => ({ ...sel }),
  catalogueState: () => ({ ...cat }),
  runState: () => ({ ...run }),
  resultsState: () => ({ ...results }),
  exportState: () => ({ ...exported }),
  draftState: () => ({ ...drafted }),
  formState: () => ({ ...formed }),
  checksumOf,
};
