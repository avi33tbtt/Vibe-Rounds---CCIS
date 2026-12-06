// Row U6 gate: the approved 0.1.0 limitations stay (LIM-01 to LIM-32 and the owner decisions); the new screens-and-tutorials lines are added after them and say they need approval.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const t = readFileSync('docs/LIMITATIONS.md', 'utf8');
test('CCIS LIMITATIONS: every earlier LIM id is still there, the new ones follow, and the banner stays', () => {
  for (let i = 1; i <= 32; i += 1) assert.ok(t.includes(`**LIM-${String(i).padStart(2, '0')}**`), `LIM-${i} is missing`);
  for (let i = 33; i <= 39; i += 1) assert.ok(t.includes(`**LIM-${i}**`), `LIM-${i} is missing`);
  assert.ok(t.indexOf('## Screens and tutorials') < t.indexOf('## Decisions only you can make'));
  assert.match(t, /not part of the 0\.1\.0 approval/);
  assert.ok(t.includes('Prototype. Synthetic data only. Not for clinical use.'));
});
