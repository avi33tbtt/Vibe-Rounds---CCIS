// Row U3.1b: the design tokens copy in CCIS. Prototype. Synthetic data only. Not for clinical use.
// The copy must equal Studio's master (hash file, and STUDIO_DIR when set); the one inline style is the copy first, then ccis-app.css;
// the CSP hash covers it; the page stays self-contained. (U3.2b: the shell file now sits between the tokens and ccis-app.css; test/ccis-shell.test.js checks the full order.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { buildApp } from '../scripts/build-app.js';

const rd = (p) => readFileSync(p, 'utf8');
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
const source = JSON.parse(rd('ccis-design-tokens-source.json'));
const STUDIO = process.env.STUDIO_DIR;

test('1 the copy matches the hash in ccis-design-tokens-source.json', () => {
  assert.equal(source.form, 'ccis-design-tokens-source/1');
  assert.deepEqual(Object.keys(source.files), ['ccis-design-tokens.css']);
  assert.equal(sha('ccis-design-tokens.css'), source.files['ccis-design-tokens.css'].sha256, 'the copy was edited here or the source file is stale');
});

test('2 against a Studio checkout (STUDIO_DIR) the copy is byte for byte equal', { skip: !STUDIO || !existsSync(join(STUDIO ?? '', 'design/tokens.css')) }, () => {
  assert.equal(sha('ccis-design-tokens.css'), sha(join(STUDIO, 'design/tokens.css')));
});

test('3 the copy is self-contained: no import, url(), external reference or markup', () => {
  const code = rd('ccis-design-tokens.css').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(code, /@import|@font-face|url\s*\(|https?:|\/\/[a-z]|expression\s*\(|javascript:|<\/?[a-z]/i);
  const own = rd('ccis-app.css').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(own, /@import|url\s*\(|https?:/i);
  assert.ok(rd('ccis-app.css').startsWith('/*'));
});

test('4 every var(--vr-x) used in either file is defined by the tokens', () => {
  const tokens = rd('ccis-design-tokens.css');
  const used = new Set([...(tokens + rd('ccis-app.css')).matchAll(/var\(--vr-([a-z0-9-]+)\)/g)].map((m) => m[1]));
  const defined = new Set([...tokens.split('@media (prefers-color-scheme:dark){')[0].matchAll(/--vr-([a-z0-9-]+):/g)].map((m) => m[1]));
  for (const u of used) assert.ok(defined.has(u), `--vr-${u} is used but not defined`);
});

test('5 the page is built from it: one inline style, copy first (then the shell copy and ccis-app.css), CSP hash matches, banner and refusal box kept', () => {
  const page = buildApp();
  const m = page.match(/<style>([\s\S]*?)<\/style>/);
  assert.equal(m[1], rd('ccis-design-tokens.css') + rd('ccis-design-shell.css') + rd('ccis-design-tour.css') + rd('ccis-design-term-help.css') + rd('ccis-app.css'));
  assert.ok(m[1].startsWith('/* Vibe Rounds shared design tokens'));
  assert.ok(page.includes(`style-src 'sha256-${createHash('sha256').update(m[1], 'utf8').digest('base64')}'`));
  assert.equal((page.match(/<style>/g) ?? []).length, 1);
  assert.match(page, /<p class="banner" role="note">Synthetic data, prototype, not for clinical use\.<\/p>/);
  assert.match(m[1], /\.refusal,\.error\{/);
});
