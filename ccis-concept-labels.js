// Human labels for concept ids (plan row U1.7a). Prototype. Synthetic data only. Not for clinical use.
//
// Pure and bundle-safe: no imports, no DOM, clock, storage or network. Same input, same output.
//
// A concept id is `<element id>.<field key in kebab case>` (the form the binder and the compatibility check use). The label is the
// `label` the element gives that field. Labels are read from the market's contextual elements only; nothing is invented. Text from a
// file is untrusted: control characters become spaces and long text is cut. The id and the key are never changed.
//
//   conceptLabels(market)      -> (conceptId) => label | undefined
//   labelFirst(label, id)      -> 'Label (id)' | id            (the label first, the id second)

export const MAX_LABEL = 80;

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const kebab = (k) => k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());

export function cleanLabel(v) {
  if (typeof v !== 'string') return '';
  // eslint-disable-next-line no-control-regex
  const s = v.replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ').replace(/\s+/g, ' ').trim();
  return s.length > MAX_LABEL ? `${s.slice(0, MAX_LABEL)}...` : s;
}

export function conceptLabels(market) {
  const byId = new Map();
  const entries = isObj(market) && isObj(market.index) && Array.isArray(market.index.entries) ? market.index.entries : [];
  const files = isObj(market) && isObj(market.files) ? market.files : {};
  for (const e of entries) {
    if (!isObj(e) || e.type !== 'contextual-element' || typeof e.id !== 'string' || typeof files[e.path] !== 'string') continue;
    let doc;
    try { doc = JSON.parse(files[e.path]); } catch { continue; }
    if (!isObj(doc) || !Array.isArray(doc.fields)) continue;
    for (const f of doc.fields) {
      if (!isObj(f) || typeof f.key !== 'string') continue;
      const label = cleanLabel(f.label);
      const id = `${e.id}.${kebab(f.key)}`;
      if (label !== '' && !byId.has(id)) byId.set(id, label); // the first (lowest-listed) element wins; ids repeat only across versions
    }
  }
  return (conceptId) => (typeof conceptId === 'string' ? byId.get(conceptId) : undefined);
}

// 'Label (id)'. With no label (or a label equal to the id) the id alone, so nothing is lost and nothing is invented.
export function labelFirst(label, id) {
  const l = cleanLabel(label);
  const i = typeof id === 'string' ? id : '';
  if (l === '' || l === i) return i;
  return i === '' ? l : `${l} (${i})`;
}
