// CCIS page shell (plan row U3.2b): the CCIS settings for the shared shell, and the view that draws it. Prototype. Synthetic data only. Not for clinical use.
// The settings point at the section ids of ccis-app.template.html. The banner is not drawn here; it stays in the template.
// ccis-shell-model.js and ccis-design-shell.css are byte copies of Studio files (see ccis-shell-source.json); this file is CCIS-only.
import { makeDom } from './ccis-app-dom.js';
import { shellModel, stepIdFromHash } from './ccis-shell-model.js';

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
      'Work through the steps in order. Each step is a section further down this page.',
      'This page reads files on this device only and makes no network requests. Nothing is kept in the browser.',
      'Guided tours are planned and will start from this button.',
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
  let model = draw();
  const details = el('details', undefined, 'vr-help');
  const body = el('div');
  body.append(...model.help.lines.map((l) => el('p', l)));
  details.append(el('summary', model.help.title), body);
  helpRoot.replaceChildren(details);
  const follow = (hash) => { const id = stepIdFromHash(config, hash); if (id !== null) model = draw(id); };
  stepsRoot.addEventListener('click', (e) => { const a = e.target.closest ? e.target.closest('a') : null; if (a) follow(a.getAttribute('href')); });
  if (view) view.addEventListener('hashchange', () => follow(view.location.hash));
  follow(view?.location?.hash);
  return { ok: true, current: () => model.current };
}
