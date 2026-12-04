// BROWSER APP, row 3.8a: the market folder picker and its two views. Prototype. Synthetic data only. Not for clinical use.
//
// DOM only through createElement and textContent (CSP, D-063). One change listener added with addEventListener, no inline
// handlers. It reads only the files the person picks, on this device, and keeps nothing: Clear empties the view and state.
// Each reply goes through `loadFromFiles` (ccis-app-market.js), which is all or nothing.

import { loadFromFiles, marketView, refusalView } from './ccis-app-market.js';
import { makeDom } from './ccis-app-dom.js';
import { plainErrorBlock } from './ccis-app-plain-error.js';
import { firstRunCard } from './ccis-app-first-run.js';

const READY = 'Ready. No shared library is loaded and nothing has been run.';
const NEW_HERE = 'New here? Load the built-in sample to look around. It is made-up data for learning, and nothing is run.';
const COLUMNS = [['id', 'ID'], ['type', 'Type'], ['version', 'Version'], ['status', 'Status'], ['checksumShort', 'Fingerprint'], ['validationSummary', 'Validation record'], ['warningCount', 'Warnings']];

// `sample` (optional, row U3.3b2) is `{ info, items }`: `info` is `sampleInfo(id)` and `items()` gives `[{path, text}]` (ccis-sample.js, passed in by the page).
// Without it there is no card and nothing else changes.
export function mountMarketView({ document, root, onState, sample }) {
  const { el, text } = makeDom(document);
  const input = el('input');
  input.type = 'file';
  input.multiple = true;
  input.setAttribute('webkitdirectory', '');
  input.setAttribute('aria-label', 'Choose shared library folder');
  const clear = el('button', 'Clear');
  clear.type = 'button';
  const result = el('div');
  result.setAttribute('aria-live', 'polite');
  const label = el('label', 'Shared library folder (a copy of the shared library folder, on this device): ');
  label.append(input);
  const cardBox = el('div');
  root.append(el('h2', 'Shared library'), cardBox, label, text(' '), clear, result);

  let ticket = 0;
  // The card shows only while nothing is loaded; a good load hides it, Clear or a refusal brings it back.
  const card = (on) => {
    const c = on && sample ? firstRunCard({ el, sample: sample.info, sentence: NEW_HERE, buttonText: 'Load the built-in sample', onLoad: loadSample }) : null;
    cardBox.replaceChildren(...(c ? [c] : []));
  };
  const report = (loaded, entries, refused, message, market = null) => onState({ loaded, entries, refused, message, market });

  function showMarket(market) {
    const view = marketView(market);
    const wrap = el('div', undefined, 'table-wrap');
    const table = el('table');
    const head = el('tr');
    for (const [, title] of COLUMNS) head.append(el('th', title));
    table.append(el('thead'), el('tbody'));
    table.tHead.append(head);
    for (const row of view.rows) {
      const tr = el('tr');
      for (const [key] of COLUMNS) tr.append(el('td', String(row[key])));
      table.tBodies[0].append(tr);
    }
    wrap.append(table);
    const kinds = Object.keys(view.counts).sort().map((k) => `${view.counts[k]} ${k}`).join(', ');
    result.replaceChildren(
      el('p', `Loaded ${view.rows.length} entries (${kinds || 'none'}). Every file matched its fingerprint in the index.`),
      el('p', 'A loaded shared library is not a trusted one: a fingerprint shows the same bytes, not who published them or that they are safe. Validation records are software checks, not clinical safety.', 'muted'),
      wrap,
    );
    card(false);
    report(true, view.rows.length, false, `Shared library loaded: ${view.rows.length} entries. Nothing has been run.`, market);
  }

  function showRefusal(r) {
    const v = refusalView(r);
    const box = el('div', undefined, 'refusal');
    box.setAttribute('role', 'alert');
    // A known code shows three plain sentences and keeps the code, the program's own sentence and the detail lines under "Details" (row U2.5d).
    const plainBox = plainErrorBlock(el, v.id, [v.sentence], v.detail);
    if (plainBox) box.append(el('strong', 'Shared library refused'), plainBox);
    else {
      box.append(el('strong', `Shared library refused (${v.id})`), el('p', v.sentence));
      if (v.detail.length) {
        const list = el('ul');
        for (const d of v.detail) list.append(el('li', d));
        box.append(list);
      }
    }
    box.append(el('p', 'Nothing was loaded and nothing has been run.'));
    result.replaceChildren(box);
    card(true);
    report(false, 0, true, 'Shared library refused. Nothing was loaded and nothing has been run.');
  }

  const apply = (outcome) => {
    if (outcome.ok) showMarket(outcome.market);
    else showRefusal(outcome.refusal);
  };

  input.addEventListener('change', async () => {
    const mine = ++ticket;
    let outcome;
    try {
      const items = [];
      for (const f of Array.from(input.files ?? [])) items.push({ path: f.webkitRelativePath || f.name, text: await f.text() });
      outcome = loadFromFiles(items);
    } catch {
      outcome = { ok: false, refusal: { id: 'M-001', detail: { code: 'read-failed' } } };
    }
    if (mine !== ticket) return; // a newer pick replaced this one
    apply(outcome);
  });

  // The sample goes through the same `loadFromFiles` as a picked folder, so every check still runs.
  function loadSample() {
    ticket += 1;
    input.value = '';
    let outcome;
    try {
      outcome = loadFromFiles(sample.items());
    } catch {
      outcome = { ok: false, refusal: { id: 'M-001', detail: { code: 'read-failed' } } };
    }
    apply(outcome);
  }

  const resetView = () => {
    ticket += 1;
    input.value = '';
    result.replaceChildren();
    card(true);
  };
  clear.addEventListener('click', () => {
    resetView();
    report(false, 0, false, READY);
  });
  card(true);
  return { reset: resetView }; // row 4.1c: the page clears this view when the marketplace view loads (no onState call)
}
