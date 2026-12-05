// Row U3.2b: the page shell in CCIS. Prototype. Synthetic data only. Not for clinical use.
// The two shared files must equal Studio's masters (hash file, and STUDIO_DIR when set); the CCIS steps point at real sections;
// the built page shows the shell; a click or hash change moves "where am I"; hostile strings stay text; the banner is unchanged.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import jsdom from 'jsdom';
import { shellModel, checkShellConfig } from '../ccis-shell-model.js';
import { CCIS_SHELL, mountShell } from '../ccis-app-shell.js';
import { buildApp } from '../scripts/build-app.js';

const { JSDOM } = jsdom;
const rd = (p) => readFileSync(p, 'utf8');
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
const source = JSON.parse(rd('ccis-shell-source.json'));
const STUDIO = process.env.STUDIO_DIR;
const cfg = (over = {}) => ({ appName: 'App', steps: [{ id: 'a', label: 'One' }, { id: 'b', label: 'Two' }], help: { title: 'Help', lines: ['Line.'], target: null }, ...over });

test('1 the two copies match the hashes in ccis-shell-source.json', () => {
  assert.equal(source.form, 'ccis-shell-source/1');
  assert.deepEqual(Object.keys(source.files), ['ccis-design-shell.css', 'ccis-shell-model.js']);
  for (const [name, f] of Object.entries(source.files)) assert.equal(sha(name), f.sha256, `${name} was edited here or the source file is stale`);
});

test('2 against a Studio checkout (STUDIO_DIR) both copies are byte for byte equal', { skip: !STUDIO || !existsSync(join(STUDIO ?? '', 'design/shell.css')) }, () => {
  for (const [name, f] of Object.entries(source.files)) assert.equal(sha(name), sha(join(STUDIO, f.from)), name);
});

test('3 the copied model is pure and still refuses a bad config with a sentence', () => {
  const code = rd('ccis-shell-model.js').split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
  assert.doesNotMatch(code, /\bimport\b|\bdocument\b|\bwindow\b|localStorage|sessionStorage|Date\.now|new Date|Math\.random|\bfetch\(/);
  for (const c of [null, {}, cfg({ appName: '' }), cfg({ steps: [{ id: '"><x', label: 'x' }] })]) { const r = checkShellConfig(c); assert.equal(r.ok, false); assert.match(r.sentence, /\w/); }
});

test('4 the CCIS steps point at real sections of the page, in page order, and the config is valid', () => {
  const page = new JSDOM(buildApp()).window.document;
  const sections = [...page.querySelectorAll('main > section')].map((s) => s.id);
  const ids = CCIS_SHELL.steps.map((s) => s.id);
  for (const id of ids) assert.ok(sections.includes(id), `step ${id} has no section`);
  assert.deepEqual(ids, sections.filter((s) => ids.includes(s)), 'steps are not in page order');
  assert.equal(shellModel(CCIS_SHELL).ok, true);
});

test('5 the built page shows the shell: app name, step links, Help; the banner and the status line are unchanged', () => {
  const html = buildApp();
  const { document } = new JSDOM(html, { runScripts: 'dangerously' }).window; // the page's own script mounts the shell
  assert.match(html, /<p class="banner" role="note">Synthetic data, prototype, not for clinical use\.<\/p>/);
  assert.ok(html.indexOf('class="banner"') < html.indexOf('class="vr-shell"'), 'the banner stays above the shell');
  assert.equal(document.querySelector('header.vr-shell h1').textContent, 'CCIS app');
  assert.equal(document.querySelectorAll('h1').length, 1);
  const links = [...document.querySelectorAll('#shell-steps a')];
  assert.deepEqual(links.map((a) => a.getAttribute('href')), CCIS_SHELL.steps.map((s) => `#${s.id}`));
  assert.equal(document.querySelectorAll('#shell-steps [aria-current="step"]').length, 1);
  assert.equal(document.querySelector('#shell-help details > summary').textContent, 'Help');
  assert.ok(document.getElementById('status'), 'the status line is still there');
});

function mounted(config, hash = '') {
  const dom = new JSDOM(buildApp(), { url: `http://localhost/${hash}` });
  const { document } = dom.window;
  const stepsRoot = document.createElement('nav');
  const helpRoot = document.createElement('div');
  document.body.append(stepsRoot, helpRoot);
  const r = mountShell({ document, stepsRoot, helpRoot, config, view: dom.window });
  return { dom, document, stepsRoot, helpRoot, r };
}

test('6 a click or a hash change moves "where am I" to that step, and only one step is current', async () => {
  const { dom, stepsRoot, r } = mounted(CCIS_SHELL);
  assert.equal(r.ok, true);
  assert.equal(r.current(), 'market');
  stepsRoot.querySelectorAll('a')[2].click();
  assert.equal(r.current(), 'run');
  assert.equal(stepsRoot.querySelectorAll('[aria-current="step"]').length, 1);
  await new Promise((res) => setTimeout(res, 30));
  dom.window.location.hash = '#results';
  await new Promise((res) => setTimeout(res, 30));
  assert.equal(r.current(), 'results');
  assert.equal(mounted(CCIS_SHELL, '#compat').r.current(), 'compat');
});

test('7 hostile strings in a config show as plain text and never become markup, a link target or a script', () => {
  const evil = '<img src=x onerror=alert(1)>';
  const { document, stepsRoot, helpRoot, r } = mounted(cfg({ appName: evil, steps: [{ id: 'a', label: evil }, { id: 'b', label: '<b>x</b>' }], help: { title: evil, lines: [evil], target: null } }));
  assert.equal(r.ok, true);
  assert.equal(stepsRoot.querySelectorAll('img, b').length, 0);
  assert.equal(helpRoot.querySelectorAll('img').length, 0);
  assert.ok(stepsRoot.textContent.includes(evil));
  assert.ok(helpRoot.textContent.includes(evil));
  assert.equal(document.querySelectorAll('img').length, 0);
  const refused = mounted(cfg({ steps: [{ id: '"><script>x</script>', label: 'x' }] }));
  assert.equal(refused.r.ok, false);
  assert.equal(refused.stepsRoot.querySelectorAll('a, script').length, 0);
});

test('8 the page style is tokens, shell, tour, then CCIS-only; one inline style; CSP hash covers it; shell CSS is self-contained', () => {
  const page = buildApp();
  const m = page.match(/<style>([\s\S]*?)<\/style>/);
  assert.equal(m[1], rd('ccis-design-tokens.css') + rd('ccis-design-shell.css') + rd('ccis-design-tour.css') + rd('ccis-design-term-help.css') + rd('ccis-app.css'));
  assert.ok(page.includes(`style-src 'sha256-${createHash('sha256').update(m[1], 'utf8').digest('base64')}'`));
  assert.equal((page.match(/<style>/g) ?? []).length, 1);
  const code = rd('ccis-design-shell.css').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(code, /@import|url\s*\(|https?:|<\/?style|<script/i);
  const tokens = rd('ccis-design-tokens.css');
  const defined = new Set([...tokens.split('@media (prefers-color-scheme:dark){')[0].matchAll(/--vr-([a-z0-9-]+):/g)].map((x) => x[1]));
  for (const u of new Set([...code.matchAll(/var\(--vr-([a-z0-9-]+)\)/g)].map((x) => x[1]))) assert.ok(defined.has(u), `--vr-${u} is used but not defined`);
});
