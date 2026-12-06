// CCIS VALIDATOR, row 5.3a: layer 5 checks that every input of a decision node has its missing states routed. Prototype. Synthetic data only.
// Pure. A node or input that is not an object is skipped, never guessed. Layout and logic only: no clinical number, no recommendation.
const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const arr = (x) => (Array.isArray(x) ? x : []);
const diag = (severity, ruleId, path, message, hint) => ({ severity, ruleId, path, message, hint });

export const MISSING_STATES = ['absent', 'unknown', 'not-collected', 'conflicting'];

export const GRAPH_RULES = [
  { ruleId: 'CCIS-V5-054', layer: 5, severity: 'warning', summary: 'A decision node input other than the first has a missing state that no outcome tests.' },
  { ruleId: 'CCIS-V5-055', layer: 5, severity: 'warning', summary: 'An answer outcome tests only missing states, so missing data would be answered as a finding.' },
];

const states = (w) => (Array.isArray(w.is) ? w.is : [w.is]);

export function nodeCoverageChecks(doc) {
  const out = [];
  if (!isObj(doc)) return out;
  arr(doc.nodes).forEach((node, i) => {
    if (!isObj(node)) return;
    const base = `/nodes/${i}`;
    const outcomes = arr(node.outcomes).filter(isObj);
    const inputs = arr(node.inputs).filter(isObj);
    inputs.slice(1).forEach((inp) => {
      if (typeof inp.key !== 'string') return;
      const seen = new Set();
      outcomes.forEach((o) => arr(o.when).forEach((w) => isObj(w) && w.input === inp.key && states(w).forEach((s) => seen.add(s))));
      const lost = MISSING_STATES.filter((s) => !seen.has(s));
      if (lost.length > 0) {
        out.push(diag('warning', 'CCIS-V5-054', `${base}/outcomes`,
          `No outcome of node "${node.id}" handles the input "${inp.key}" when it is in the state ${lost.map((s) => `"${s}"`).join(', ')}.`,
          'Add an outcome for each missing state. A missing input must never fall through as normal.'));
      }
    });
    arr(node.outcomes).forEach((o, j) => {
      if (!isObj(o) || o.kind !== 'answer') return;
      const when = arr(o.when).filter(isObj);
      if (when.length > 0 && when.every((w) => states(w).every((s) => MISSING_STATES.includes(s)))) {
        out.push(diag('warning', 'CCIS-V5-055', `${base}/outcomes/${j}`,
          `The answer outcome "${o.id}" of node "${node.id}" tests only missing states, so missing data would be answered as a finding.`,
          'Use the kind missing-data, conflicting or indeterminate for an outcome that tests only missing states.'));
      }
    });
  });
  return out;
}
