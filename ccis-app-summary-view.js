// BROWSER APP, plan row U3.7b: the printable run summary. Prototype. Synthetic data only. Not for clinical use.
//
// Draws runSummary with createElement and textContent only (CSP); no inline handlers or styles, no storage, no network.
// "Print summary" marks the page body so the @media print rules in ccis-app.css leave only the banner and this summary,
// then asks the browser to print. The mark is removed afterwards.
import { makeDom } from './ccis-app-dom.js';
import { runSummary, EMPTY_SENTENCES } from './ccis-run-summary.js';

export const PRINT_CLASS = 'printing-summary';

export function mountSummaryView({ document, root, getConceptLabel, print }) {
  const { el } = makeDom(document);
  const box = el('div', undefined, 'run-summary');
  root.append(box);
  const view = document.defaultView;
  const doPrint = typeof print === 'function' ? print : () => view.print();
  const unmark = () => document.body.classList.remove(PRINT_CLASS);
  view.addEventListener('afterprint', unmark);

  const reset = () => { unmark(); box.replaceChildren(); };

  function show(record) {
    const m = runSummary(record, { conceptLabel: getConceptLabel });
    if (m.state === 'none') { reset(); return; }
    const button = el('button', 'Print summary');
    button.type = 'button';
    button.addEventListener('click', () => {
      document.body.classList.add(PRINT_CLASS);
      try { doPrint(); } catch { unmark(); }
    });
    const parts = [el('h3', m.title), button, el('p', m.headline)];
    if (m.state === 'completed') {
      for (const [heading, key] of [['What is recorded', 'recorded'], ['What is missing', 'missing'], ['What was not enabled', 'notEnabled']]) {
        const ul = el('ul');
        for (const t of m[key]) ul.append(el('li', t));
        parts.push(el('h4', heading), m[key].length ? ul : el('p', EMPTY_SENTENCES[key]));
      }
    }
    const foot = el('div', undefined, 'small');
    foot.append(el('h4', 'Where this came from'));
    for (const t of m.footer) foot.append(el('p', t));
    parts.push(foot, el('p', m.note));
    box.replaceChildren(...parts);
  }

  return { show, reset };
}
