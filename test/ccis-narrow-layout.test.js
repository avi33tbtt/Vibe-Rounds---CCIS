// Row U3.9b: the narrow-screen rules are in the built page, screen only. jsdom does no layout; widths were measured in a real browser by hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildApp } from '../scripts/build-app.js';

test('the narrow-screen block wraps long text, keeps tables in their box and hides nothing', () => {
  const css = readFileSync('ccis-app.css', 'utf8');
  const block = css.slice(css.indexOf('/* U3.9b'));
  assert.match(block, /@media screen and \(max-width:48rem\)/);
  assert.match(block, /main\{overflow-wrap:anywhere\}/);
  assert.match(block, /main table\{[^}]*overflow-x:auto/);
  assert.doesNotMatch(block, /display:none/);
  assert.ok(buildApp().includes('main{overflow-wrap:anywhere}'));
});
