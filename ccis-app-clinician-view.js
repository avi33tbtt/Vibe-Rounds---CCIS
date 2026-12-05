// BROWSER APP, row 4.6c: the clinician view. Prototype. Synthetic data only. Not for clinical use.
//
// Draws clinicianModel and GUIDANCE with createElement and textContent only (CSP); no inline handlers, no storage,
// no network. Status is icon + word + colour (U3.5c), never colour alone. onState carries booleans and counts, never a value, id or text.
// The draft-wording sentence stays until the frozen marker says reviewed; this view never changes the marker.
// Not wired into the page yet (row 4.6d).

import { makeDom } from './ccis-app-dom.js';
import { clinicianModel } from './ccis-app-clinician.js';
import { GUIDANCE } from './ccis-app-guidance.js';
import { statusBadge } from './ccis-status-badge.js';

const S_NONE = 'No run yet.';
// Row U3.3b5: one pointer line after the empty sentence (same wording in the results and clinician views; test/ccis-app-display-names.test.js keeps them equal).
const SAMPLE_POINTER = 'Load the built-in sample library and sample case at the top of the page, choose a pathway and press Run to see this screen with data.';
const S_DRAFT = 'The guidance wording is a draft and has not been reviewed.';
const S_NOTHING_MISSING = 'Nothing skipped or omitted.';
const ROW_CAP = 100;

export function mountClinicianView({ document, root, onState }) {
  const { el, text } = makeDom(document);
  const draft = GUIDANCE.wording.status !== 'reviewed';
  const body = el('div');
  body.setAttribute('aria-live', 'polite');

  const guide = el('details');
  guide.open = true;
  guide.append(el('summary', GUIDANCE.title));
  for (const s of GUIDANCE.sections) {
    const ul = el('ul');
    for (const t of s.items) ul.append(el('li', t));
    guide.append(el('h3', s.heading), ul);
  }
  root.append(el('h2', 'Clinician reading'), ...(draft ? [el('p', S_DRAFT, 'refusal')] : []), guide, body);

  const state = (o) => onState({ shown: false, state: 'none', rows: 0, documented: 0, needsData: 0, indeterminate: 0, draftWording: draft, ...o });
  const list = (items, cls) => {
    const ul = el('ul', undefined, cls);
    for (const t of items) ul.append(el('li', t));
    return ul;
  };

  const reset = () => {
    body.replaceChildren(el('p', S_NONE, 'muted'), el('p', SAMPLE_POINTER, 'muted'));
    state({});
  };

  function show(run) {
    const m = clinicianModel(run);
    if (m.state !== 'completed') {
      body.replaceChildren(el('p', m.headline, 'refusal'), el('p', m.note, 'muted'));
      state({ state: m.state });
      return;
    }
    const parts = [el('p', m.headline)];
    const shownRows = m.rows.slice(0, ROW_CAP);
    const byAnalytic = new Map();
    for (const r of shownRows) {
      if (!byAnalytic.has(r.analytic)) byAnalytic.set(r.analytic, []);
      byAnalytic.get(r.analytic).push(r);
    }
    for (const [name, rows] of byAnalytic) {
      const ul = el('ul');
      for (const r of rows) {
        const li = el('li');
        const b = statusBadge(r.status); // U3.5c: icon + word + colour, then the full sentence; never colour alone
        li.append(el('strong', r.outputId), text(' '), el('span', `${b.icon} ${b.word}`, b.cls), el('span', ` ${r.statusText}`));
        if (r.status === 'documented') li.append(el('span', ` ${r.shown}`));
        if (r.why.length) li.append(list(r.why, 'small'));
        ul.append(li);
      }
      parts.push(el('h3', name), ul);
    }
    if (m.rows.length > ROW_CAP) parts.push(el('p', `and ${m.rows.length - ROW_CAP} more`, 'muted'));
    const missing = m.missing.map((x) => `${x.id} ${x.version}: ${x.reason}`.replace(/\s+:/, ':'));
    const d = el('details');
    d.open = missing.length > 0;
    d.append(el('summary', 'Missing'), missing.length ? list(missing) : el('p', S_NOTHING_MISSING));
    parts.push(d, el('p', m.note, 'muted'));
    body.replaceChildren(...parts);
    state({ shown: true, state: 'completed', rows: m.rows.length, documented: m.counts.documented, needsData: m.counts.needsData, indeterminate: m.counts.indeterminate });
  }

  reset();
  return { show, reset };
}
