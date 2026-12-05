// CCIS page shell (plan row U3.2b): the CCIS settings for the shared shell, and the view that draws it. Prototype. Synthetic data only. Not for clinical use.
// The settings point at the section ids of ccis-app.template.html. The banner is not drawn here; it stays in the template.
// ccis-shell-model.js and ccis-design-shell.css are byte copies of Studio files (see ccis-shell-source.json); this file is CCIS-only.
import { makeDom } from './ccis-app-dom.js';
import { shellModel, stepIdFromHash } from './ccis-shell-model.js';
import { STEP_SECTIONS, ALL_SECTION_IDS, stepOfSection, nextStepId } from './ccis-step-sections.js';

export const CCIS_SHELL = Object.freeze({
  appName: 'CCIS app',
  steps: [
    { id: 'market', label: 'Load' },
    { id: 'compat', label: 'Check fit' },
    { id: 'run', label: 'Run' },
    { id: 'results', label: 'Read results' },
  ],
  help: {
    title: 'Help',
    lines: [
      'Work through the steps in order. Choosing a step shows only that step\'s sections.',
      'This page reads files on this device only and makes no network requests. Nothing is kept in the browser.',
      'A short guided tour on how to read a result starts from the first card under Start here.',
    ],
    target: null,
  },
});

// Draws the step bar and the Help button into two empty places and keeps "where am I" in step with the link last used.
export function mountShell({ document, stepsRoot, helpRoot, config = CCIS_SHELL, view = document.defaultView }) {
  const { el, text } = makeDom(document);
  const first = shellModel(config);
  if (!first.ok) { stepsRoot.textContent = first.sentence; return { ok: false, sentence: first.sentence }; }
  const draw = (currentId) => {
    const m = shellModel(config, currentId);
    const list = el('ul');
    for (const s of m.steps) {
      const a = el('a');
      a.setAttribute('href', s.href); // a fixed "#id" checked by ccis-shell-model.js
      a.append(el('span', `${s.number}`, 'vr-step-no'), text(` ${s.label}`));
      if (s.current) a.setAttribute('aria-current', 'step');
      const li = el('li');
      li.append(a);
      list.append(li);
    }
    stepsRoot.replaceChildren(list);
    return m;
  };
  // U3.5b: only the sections of the current step are shown (the `hidden` attribute; nothing is removed, so ids and wiring stay).
  const order = config.steps.map((x) => x.id);
  const nextP = document.querySelector('main') ? el('p', undefined, 'vr-next') : null;
  if (nextP) document.querySelector('main').append(nextP);
  const apply = (currentId) => {
    for (const id of ALL_SECTION_IDS) { const n = document.getElementById(id); if (n) n.hidden = !STEP_SECTIONS[currentId]?.includes(id); }
    if (!nextP) return;
    const nid = nextStepId(order, currentId);
    nextP.replaceChildren();
    if (nid === null) return;
    const a = el('a');
    a.setAttribute('href', `#${nid}`);
    a.append(text(`Next step: ${config.steps.find((x) => x.id === nid).label}`));
    nextP.append(a);
  };
  const drawAll = (currentId) => { const m = draw(currentId); apply(m.current); return m; };
  let model = drawAll();
  const details = el('details', undefined, 'vr-help');
  const body = el('div');
  body.append(...model.help.lines.map((l) => el('p', l)));
  details.append(el('summary', model.help.title), body);
  helpRoot.replaceChildren(details);
  const follow = (hash) => { const id = stepIdFromHash(config, hash) ?? stepOfSection(String(hash ?? '').replace(/^#/, '')); if (id !== null) model = drawAll(id); };
  const onClick = (e) => { const a = e.target.closest ? e.target.closest('a') : null; if (a) follow(a.getAttribute('href')); };
  stepsRoot.addEventListener('click', onClick);
  if (nextP) nextP.addEventListener('click', onClick);
  if (view) view.addEventListener('hashchange', () => follow(view.location.hash));
  follow(view?.location?.hash);
  return { ok: true, current: () => model.current };
}
