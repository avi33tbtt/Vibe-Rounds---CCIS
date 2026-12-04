// SAMPLE DATA ACCESS (task U4.2b): the built-in synthetic shared libraries and case snapshots, as the same inputs the existing loaders take.
// Pure: no DOM, clock, network, randomness or browser storage. Prototype. Synthetic data only. Not for clinical use.
// Nothing here loads anything: the caller passes `libraryItems(id)` to `loadFromFiles` (ccis-app-market.js) and `JSON.parse(caseText(id))`
// to `importEnvelope` (ccis-import.js), so every check those make still runs. Data is built by scripts/build-sample.js; not wired to a screen yet (U3.3b).
import { SAMPLE_DATA } from './ccis-sample-data.js';

export const SAMPLE_LABEL = SAMPLE_DATA.label;
const find = (id) => SAMPLE_DATA.sets.find((s) => s.id === id);

// -> [{ id, title, caseTitle }] in a fixed order.
export const sampleSets = () => SAMPLE_DATA.sets.map(({ id, title, caseTitle }) => ({ id, title, caseTitle }));

// -> [{ path, text }] with the folder name first, as the browser's folder picker gives them; [] for an unknown id.
export function libraryItems(id) {
  const s = find(id);
  return s ? Object.entries(s.library).map(([path, text]) => ({ path: `${s.folder}/${path}`, text })) : [];
}

// -> the exact text of the sample case snapshot file; null for an unknown id.
export const caseText = (id) => find(id)?.caseText ?? null;

// -> a fixed summary for a screen.
export function sampleInfo(id) {
  const s = find(id);
  return s ? { label: SAMPLE_LABEL, id: s.id, title: s.title, caseTitle: s.caseTitle, libraryFiles: Object.keys(s.library).length - 1 } : null;
}
