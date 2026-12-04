// BROWSER APP, row U3.3b1: the one first-run card every empty screen uses. Prototype. Synthetic data only. Not for clinical use.
// DOM only through the `el` of ccis-app-dom.js (textContent, fixed tags and classes). Pure apart from the nodes it makes.
// It loads nothing itself: the screen passes `onLoad`, which calls the same loader as a picked file. No screen uses it yet (U3.3b2).
// `sample` is the object from `sampleInfo(id)` (ccis-sample.js). Without one there is no card, so a screen with no sample shows nothing.

export function firstRunCard({ el, sample, sentence, buttonText, onLoad }) {
  if (!sample || typeof sample !== 'object' || typeof sample.label !== 'string') return null;
  const button = el('button', buttonText, 'primary');
  button.type = 'button';
  button.addEventListener('click', () => { if (typeof onLoad === 'function') onLoad(); });
  const card = el('div', undefined, 'first-run');
  card.append(el('p', sentence), el('p', sample.label, 'muted'), button);
  return card;
}
