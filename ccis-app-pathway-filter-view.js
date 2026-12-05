// BROWSER APP, ecosystem row E3 (ED-133): the pathway filter view. Prototype. Synthetic data only. Not for clinical use.
//
// Shows the rows of analyticsForPathway (E2). Elements are made with createElement and textContent only (CSP, D-063);
// listeners through addEventListener; nothing is stored. It lists which analytics inputs line up with a pathway.
// It never says a package may run. Not wired into the page yet (E4).

import { labelFirst } from './ccis-concept-labels.js';
import { OUTCOMES, PREVIEW_BANNER } from './ccis-compat.js';
import { makeDom } from './ccis-app-dom.js';

const S_NONE = 'No pathway chosen yet.';
const S_NOTE = 'This lists which analytics inputs line up with the pathway. It does not check data and does not allow a run.';
const UNKNOWN = 'Unrecognised';
const CAP = 50;
const FILTERS = [['all', 'All'], ['fits', 'Inputs line up'], ['partial', 'Some inputs missing'], ['no-overlap', 'No inputs line up']];
const FILTER_LABEL = new Map(FILTERS.slice(1));

const isObj = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v) => (typeof v === 'string' ? v : '');
const strs = (v) => (Array.isArray(v) ? v.filter((s) => typeof s === 'string') : []);

export function mountPathwayFilterView({ document, root, onState }) {
  const { el } = makeDom(document);
  const body = el('div');
  body.setAttribute('aria-live', 'polite');
  root.append(el('h2', 'Analytics for the pathway'), body);

  const state = (o) => onState({ shown: false, rows: 0, visible: 0, filter: 'all', ...o });
  const list = (title, items) => {
    if (!items.length) return null;
    const ul = el('ul');
    for (const t of items) ul.append(el('li', t));
    const box = el('div');
    box.append(el('h3', title), ul); // U3.8b: no skipped heading level
    return box;
  };

  function rowNode(r, labels = {}) {
    const named = (ids) => strs(ids).map((c) => labelFirst(Object.hasOwn(labels, c) ? labels[c] : '', c));   // U1.7a: label first, id second
    const known = FILTER_LABEL.has(r.filter);
    const outcome = Object.hasOwn(OUTCOMES, r.staticOutcome) ? OUTCOMES[r.staticOutcome] : UNKNOWN;
    const d = el('details');
    d.append(el('summary', `${str(r.id)} ${str(r.version)}: ${known ? FILTER_LABEL.get(r.filter) : UNKNOWN}, ${outcome}`));
    d.append(el('p', r.listed === 'required' || r.listed === 'optional' ? `Listed by the pathway as ${r.listed}.` : 'Not listed by the pathway.'));
    const reasons = (Array.isArray(r.reasons) ? r.reasons : []).filter(isObj).map((x) => `${str(x.reason)}: ${str(x.meaning)}`);
    const shown = reasons.slice(0, CAP);
    if (reasons.length > CAP) shown.push(`and ${reasons.length - CAP} more`);
    for (const part of [list('Inputs', named(r.inputs)), list('Missing', named(r.missing)), list('Reasons', shown)]) if (part) d.append(part);
    return { node: d, filter: known ? r.filter : null };
  }

  const showSentence = (sentence) => {
    body.replaceChildren(el('p', sentence, 'refusal'));
    state({});
  };
  const reset = () => {
    body.replaceChildren(el('p', S_NONE, 'muted'));
    state({});
  };

  function show(result) {
    if (!isObj(result) || result.ok !== true || !Array.isArray(result.rows)) return showSentence(isObj(result) && typeof result.sentence === 'string' ? result.sentence : S_NONE);
    const labels = isObj(result.labels) ? result.labels : {};
    const rows = result.rows.filter(isObj).map((r) => rowNode(r, labels));
    const p = isObj(result.pathway) ? result.pathway : {};
    const select = el('select');
    select.setAttribute('aria-label', 'Filter analytics');
    for (const [value, label] of FILTERS) { const o = el('option', label); o.value = value; select.append(o); }
    const apply = () => {
      const f = select.value;
      let visible = 0;
      for (const r of rows) { r.node.hidden = !(f === 'all' || r.filter === f); if (!r.node.hidden) visible += 1; }
      state({ shown: true, rows: rows.length, visible, filter: f });
    };
    select.addEventListener('change', apply);
    body.replaceChildren(
      el('p', PREVIEW_BANNER, 'muted'),
      el('p', `Pathway ${str(p.id)} ${str(p.version)}: ${strs(result.concepts).length} clinical items, ${rows.length} analyses.`),
      el('p', S_NOTE),
      select,
      ...rows.map((r) => r.node),
    );
    apply();
  }

  reset();
  return { show, showSentence, reset };
}
