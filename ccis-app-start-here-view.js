// START HERE VIEW (row U4.1b): three cards, each with a link to a part of the page and a tour button when its tour is ready.
// Prototype. Synthetic data only. Not for clinical use. Text reaches the page only through the DOM helper (textContent);
// a link is only ever "#id" from the model, so a string in the data cannot become a script link.
import { makeDom } from './ccis-app-dom.js';
import { startCards } from './ccis-start-here-model.js';

// mountStartHere({ document, root, config, ready, onTour }) -> { ok } or { ok: false, sentence }. onTour(tourId) starts a tour.
export function mountStartHere({ document, root, config, ready = [], onTour }) {
  const { el } = makeDom(document);
  const m = startCards(config, ready);
  if (!m.ok) { root.replaceChildren(el('p', m.sentence, 'muted')); return { ok: false, sentence: m.sentence }; }
  const details = el('details', undefined, 'start-here');
  details.setAttribute('open', '');
  details.append(el('summary', 'Start here'));
  const grid = el('div', undefined, 'start-here-cards');
  for (const c of m.cards) {
    const card = el('div', undefined, 'card');
    card.setAttribute('data-card', c.id);
    card.append(el('h2', c.title), el('p', c.summary)); // U3.8b: the level under the page's h1
    const row = el('div', undefined, 'actions');
    if (c.href !== null) { const a = el('a', 'Go to this part'); a.setAttribute('href', c.href); row.append(a); }
    if (c.tour !== null && c.tour.ready) {
      const b = el('button', 'Start the tour', 'primary');
      b.setAttribute('type', 'button');
      b.addEventListener('click', () => { if (typeof onTour === 'function') onTour(c.tour.id); });
      row.append(b);
    } else if (c.tour !== null) row.append(el('span', 'The tour is not ready yet.', 'muted'));
    card.append(row);
    grid.append(card);
  }
  details.append(grid);
  root.replaceChildren(details);
  return { ok: true };
}
