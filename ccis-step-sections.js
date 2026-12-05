// STEP SECTIONS (plan row U3.5b): which page sections belong to which of the four steps. Prototype. Synthetic data only. Not for clinical use.
// Pure data and two lookups: no DOM, clock, storage or network. Section ids are the ids of ccis-app.template.html and never change.
// Each group holds the step's own id, so a step link "#id" always lands inside its group (page order inside a group is unchanged).
export const STEP_SECTIONS = Object.freeze({
  market: Object.freeze(['market', 'remote', 'import', 'draft', 'form']),
  compat: Object.freeze(['select', 'compat', 'pathfilter']),
  run: Object.freeze(['run']),
  results: Object.freeze(['results', 'clinician', 'export']),
});

// Every section id, in page order of the groups.
export const ALL_SECTION_IDS = Object.freeze(Object.values(STEP_SECTIONS).flat());

// The step a section belongs to, or null for an id that is not a section.
export const stepOfSection = (id) => Object.keys(STEP_SECTIONS).find((s) => STEP_SECTIONS[s].includes(id)) ?? null;

// The step that follows `stepId` in `order` (an array of step ids), or null after the last or for an unknown id.
export const nextStepId = (order, stepId) => { const i = order.indexOf(stepId); return i >= 0 && i < order.length - 1 ? order[i + 1] : null; };
