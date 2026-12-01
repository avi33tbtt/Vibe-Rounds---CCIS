// The glossary as data, read from ccis-glossary.json (plan row U2.3b). Prototype. Synthetic data only. Not for clinical use.
// ccis-glossary.js (lookup) and ccis-glossary.json are byte copies from Studio; see ccis-glossary-source.json. No DOM, clock, storage or network.
// The only imports are the lookup module and the JSON itself. Wording is draft-unreviewed until a clinician decides it.

import raw from './ccis-glossary.json' with { type: 'json' };
import { parseGlossary } from './ccis-glossary.js';

const parsed = parseGlossary(JSON.parse(JSON.stringify(raw)));
if (parsed.errors) throw new Error(`ccis-glossary.json is not a valid glossary: ${parsed.errors.join('; ')}`);

export const GLOSSARY = parsed;
export { lookup, describe } from './ccis-glossary.js';
