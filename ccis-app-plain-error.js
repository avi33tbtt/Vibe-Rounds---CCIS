// PLAIN ERROR BLOCK (plan row U2.5d): three plain sentences (what happened, why it matters, what to do next) and the code under a collapsed "Details".
// Prototype. Synthetic data only. Not for clinical use. Display only: the code and the program's own wording are kept, in Details.
// Text reaches the page only through the el() helper (textContent), so a hostile string from a file stays text. Pure apart from the helper it is given.

import { plainSentences } from './ccis-plain-errors-data.js';

const clean = (v) => (typeof v === 'string' ? v : String(v ?? '')).replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ').slice(0, 300);

// Returns a div, or null when CCIS has no plain text for the code (the caller then shows what it showed before).
// `lines` are extra Details sentences (the program's own sentence, a place); `items` are detail lines shown as a list (key: value). All are plain text.
export function plainErrorBlock(el, code, lines = [], items = []) {
  const p = plainSentences(code);
  if (!p) return null;
  const box = el('div', undefined, 'plain-error');
  box.append(el('p', p.what), el('p', p.why), el('p', p.next));
  const d = el('details');
  d.append(el('summary', 'Details'), el('p', `Code: ${clean(code)}`));
  for (const l of lines) d.append(el('p', clean(l)));
  if (items.length) { const ul = el('ul'); for (const i of items) ul.append(el('li', clean(i))); d.append(ul); }
  box.append(d);
  return box;
}

// A short block for a list of validator rows: one entry per distinct known rule id (in first-seen order), each with its three sentences.
export function plainRuleBlock(el, ruleIds) {
  const seen = [];
  for (const id of Array.isArray(ruleIds) ? ruleIds : []) if (typeof id === 'string' && !seen.includes(id) && plainSentences(id)) seen.push(id);
  if (seen.length === 0) return null;
  const box = el('div', undefined, 'plain-error');
  box.append(el('p', 'In plain words:'));
  const ul = el('ul');
  for (const id of seen.slice(0, 40)) {
    const p = plainSentences(id);
    const li = el('li');
    li.append(el('span', `${p.what} ${p.why} ${p.next}`), el('details'));
    li.lastChild.append(el('summary', 'Details'), el('p', `Code: ${clean(id)}`));
    ul.append(li);
  }
  box.append(ul);
  return box;
}
