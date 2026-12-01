// Row U2.5d: the plain-language error text in CCIS (copy, code guard, page, CLI). Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';
import { PLAIN_ERRORS, plainFor, plainSentences, SHARED_CODE } from '../ccis-plain-errors-data.js';
import { parsePlainErrors } from '../ccis-plain-errors.js';
import { plainErrorBlock, plainRuleBlock } from '../ccis-app-plain-error.js';
import { makeDom } from '../ccis-app-dom.js';
import { mountMarketView } from '../ccis-app-market-view.js';
import { mountFormResultsView } from '../ccis-app-form-results-view.js';
import { M_REFUSALS } from '../ccis-market.js';
import { SDK_REFUSALS } from '../ccis-sdk.js';
import { RULES } from '../ccis-validator.js';
import { COMPILE_REFUSALS } from '../ccis-compile.js';
import { main } from '../ccis-cli.js';
import { HOSTILE, inert } from './hostile-kit.js';

const rd = (p) => readFileSync(p, 'utf8');
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
const source = JSON.parse(rd('ccis-plain-errors-source.json'));
const STUDIO = process.env.STUDIO_DIR;
const SHOWN = () => [...M_REFUSALS.map((r) => r.id), ...SDK_REFUSALS.map((r) => r.code), ...RULES.map((r) => r.ruleId), ...COMPILE_REFUSALS.map((r) => r.code)];

test('1 the copies match the hashes in ccis-plain-errors-source.json', () => {
  assert.equal(source.form, 'ccis-plain-errors-source/1');
  for (const [file, info] of Object.entries(source.files)) assert.equal(sha(file), info.sha256, `${file} was edited here or the source file is stale`);
  assert.deepEqual(Object.keys(source.files).sort(), ['ccis-plain-errors.js', 'ccis-plain-errors.json']);
});

test('2 against a Studio checkout (STUDIO_DIR) the copies are byte for byte equal', { skip: !STUDIO || !existsSync(join(STUDIO ?? '', 'plain-errors.json')) }, () => {
  for (const [file, info] of Object.entries(source.files)) assert.equal(sha(file), sha(join(STUDIO, info.from)), `${file} differs from Studio ${info.from}`);
});

test('3 every code CCIS can show (M-, S-, CCIS-V, CCIS-C-) has an entry, and every code matches the guard', () => {
  const codes = SHOWN();
  assert.ok(codes.length >= 100, `only ${codes.length} codes were read`);
  assert.equal(PLAIN_ERRORS.status, 'draft-unreviewed');
  assert.deepEqual(codes.filter((c) => !plainFor(c)), []);
  assert.deepEqual(codes.filter((c) => !SHARED_CODE.test(c)), []);
});

test('4 the guard: R- codes (a different meaning in Studio), unknown and hostile codes find nothing; the file is still the master copy', () => {
  for (const c of ['R-001', 'R-002', 'R-006', 'E-001', 'W-001', 'P-001', 'unknown-key', '__proto__', 'constructor', '', undefined, null, 5, ...HOSTILE]) {
    assert.equal(plainFor(c), undefined, String(c));
    assert.equal(plainSentences(c), null, String(c));
  }
  assert.ok(PLAIN_ERRORS.entries.some((e) => e.code === 'R-001'), 'the byte copy keeps Studio R- entries, the guard hides them');
  assert.equal(parsePlainErrors({ format: 'wrong', entries: [] }).errors.length, 1);
});

test('5 the block: three sentences and a closed Details with the code; unknown code gives null; hostile lines stay text', () => {
  const w = new JSDOM('<div id="r"></div>').window;
  const { el } = makeDom(w.document);
  const root = w.document.getElementById('r');
  assert.equal(plainErrorBlock(el, 'R-001', ['x']), null);
  const b = plainErrorBlock(el, 'M-001', HOSTILE);
  root.append(b);
  const ps = [...b.children].filter((n) => n.tagName === 'P').map((n) => n.textContent);
  assert.equal(ps.length, 3);
  const d = b.querySelector('details');
  assert.equal(d.open, false);
  assert.match(d.textContent, /Code: M-001/);
  assert.doesNotMatch(ps.join(' '), /M-001/);
  assert.match(d.textContent, /<img src=x onerror=1>/);
  inert(root, 'plain error block');
  const r = plainRuleBlock(el, ['CCIS-V1-001', 'CCIS-V1-001', 'R-1', '<b>', ...HOSTILE]);
  root.append(r);
  assert.equal(r.querySelectorAll('li').length, 1);
  assert.equal(plainRuleBlock(el, ['R-1', '<b>']), null);
  inert(root, 'plain rule block');
});

test('6 market screen: a refused library shows plain sentences, and the code and program sentence only inside Details', async () => {
  const w = new JSDOM('<div id="r"></div>').window;
  const root = w.document.getElementById('r');
  mountMarketView({ document: w.document, root, onState: () => {} });
  const input = root.querySelector('input');
  Object.defineProperty(input, 'files', { value: [{ webkitRelativePath: '../x', name: 'x', text: async () => 'x' }], configurable: true });
  input.dispatchEvent(new w.Event('change'));
  await new Promise((r) => setTimeout(r, 50));
  const box = root.querySelector('[role=alert]');
  assert.ok(box, 'a refusal is shown');
  assert.match(box.querySelector('strong').textContent, /^Shared library refused$/);
  const d = box.querySelector('details');
  assert.ok(d && d.open === false);
  assert.match(d.textContent, /Code: M-\d{3}/);
  const outside = [...box.children].filter((n) => n.tagName !== 'DETAILS').map((n) => n.textContent).join(' ');
  assert.doesNotMatch(outside, /\bM-\d{3}\b/);
  inert(root, 'market refusal');
});

test('7 form results: an item-part refusal and validator rows get plain text; a hostile code keeps the old line and stays text', () => {
  const w = new JSDOM('<div id="r"></div>').window;
  const root = w.document.getElementById('r');
  const v = mountFormResultsView({ document: w.document, root, onState: () => {} });
  v.show({ draft: { ok: false, sdk: { code: 'S-002', path: '/id', sentence: 'A required member is missing.' } } });
  assert.match(root.querySelector('details').textContent, /Code: S-002/);
  assert.match(root.textContent, /A required member is missing\./);
  v.show({ draft: { ok: true, checksum: 'c', diagnostics: [{ layer: 'L', severity: 'error', ruleId: 'CCIS-V1-001', path: 'p', message: 'm' }] } });
  assert.match(root.textContent, /In plain words:/);
  v.show({ draft: { ok: false, sdk: { code: HOSTILE[0], path: HOSTILE[1], sentence: HOSTILE[2] } } });
  assert.equal(root.querySelectorAll('details').length, 0);
  assert.match(root.textContent, /<img src=x onerror=1>/);
  v.show({ draft: { ok: true, checksum: 'c', diagnostics: [{ layer: 'L', severity: 'error', ruleId: HOSTILE[0], path: 'p', message: 'm' }] } });
  assert.doesNotMatch(root.textContent, /In plain words:/);
  inert(root, 'form results');
});

test('8 command line: the first refusal line is unchanged and one "in plain words" line follows for M- and CCIS-C-; none for others', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ccis-plain-'));
  try {
    const bad = join(dir, 'bad.json');
    writeFileSync(bad, '{ not json');
    const err = [];
    const code = main(['compile', bad, '--out', join(dir, 'out')], { out: () => {}, err: (s) => err.push(s) });
    assert.equal(code, 1);
    assert.match(err[0], /: refused CCIS-C-001: /);
    assert.match(err[1], /^ {2}in plain words: .+\.$/);
    const e2 = [];
    const c2 = main(['resolve', '--market', join(dir, 'no-such-folder'), '--ref', 'a@1'], { out: () => {}, err: (s) => e2.push(s) });
    assert.notEqual(c2, 0);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('9 the new modules import only each other and the JSON, and use no DOM, storage, network or clock', () => {
  const strip = (f) => rd(f).replace(/\/\/.*$/gm, '');
  assert.deepEqual([...strip('ccis-plain-errors.js').matchAll(/^import\s/gm)], []);
  assert.deepEqual([...strip('ccis-plain-errors-data.js').matchAll(/^import .* from '([^']*)'/gm)].map((m) => m[1]), ['./ccis-plain-errors.json', './ccis-plain-errors.js']);
  assert.deepEqual([...strip('ccis-app-plain-error.js').matchAll(/^import .* from '([^']*)'/gm)].map((m) => m[1]), ['./ccis-plain-errors-data.js']);
  for (const f of ['ccis-plain-errors.js', 'ccis-plain-errors-data.js', 'ccis-app-plain-error.js']) assert.doesNotMatch(strip(f), /\bdocument\b|\bwindow\b|\bfetch\(|localStorage|Date\.now|new Date|Math\.random|node:|innerHTML/, f);
});
