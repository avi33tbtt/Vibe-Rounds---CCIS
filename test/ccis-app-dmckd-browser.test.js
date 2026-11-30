// Row 4.5g.2: real-browser smoke for the diabetes and CKD demo. Prototype. Synthetic data only. Not for clinical use.
// Loads the committed index.html over file:// in a real headless Chrome (no server, no network), picks market-diabetes-ckd/ through the
// real folder input and runs the demo. No Chrome: every case is skipped locally (set CHROME_PATH) and fails when CI is set.
// A fully skipped run is NOT a pass (D-325). Helpers are copied from ccis-app-browser.test.js on purpose (D-325).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import puppeteer from 'puppeteer-core';

const CANDIDATES = [
  process.env.CHROME_PATH,
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
];
const CHROME = CANDIDATES.find((p) => p && existsSync(p));
const SKIP = !CHROME && !process.env.CI ? 'no Chrome found (set CHROME_PATH); this test is required in CI' : false;
const OPTS = { skip: SKIP, timeout: 30000 };
const PAGE = pathToFileURL(resolve('index.html')).href;
const DIR = resolve('market-diabetes-ckd');
const PATH = 'diabetes-ckd.documentation-path@0.1.0';
const idx = JSON.parse(readFileSync('market-diabetes-ckd/index.json', 'utf8'));
const fx = (n, ext) => JSON.parse(readFileSync(`ccis/fixtures/diabetes-ckd/${n}.${ext}.json`, 'utf8'));

let browser;
let tmp;
before(async () => {
  if (!CHROME) {
    if (process.env.CI) throw new Error('Chrome was not found and CI is set: the real-browser test is required in CI');
    return;
  }
  const noSandbox = process.env.CI || process.getuid?.() === 0;
  browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: noSandbox ? ['--no-sandbox'] : [] });
  tmp = mkdtempSync(join(tmpdir(), 'ccis-dmckd-'));
});
after(async () => {
  await browser?.close();
  if (tmp) rmSync(tmp, { recursive: true, force: true });
});

async function openPage() {
  const page = await browser.newPage();
  const seen = { requests: [], errors: [] };
  page.on('request', (r) => seen.requests.push(r.url()));
  page.on('console', (m) => { if (m.type() === 'error') seen.errors.push(m.text().slice(0, 120)); });
  page.on('pageerror', (e) => seen.errors.push(String(e.message).slice(0, 120)));
  await page.evaluateOnNewDocument(() => {
    window.__csp = [];
    document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(e.violatedDirective));
  });
  await page.goto(PAGE);
  return { page, seen };
}
async function pick(page, selector, paths, doneFn) {
  const input = await page.$(selector);
  const [chooser] = await Promise.all([page.waitForFileChooser({ timeout: 5000 }), input.click()]);
  await chooser.accept(paths);
  await page.waitForFunction(doneFn, { timeout: 5000 });
}
const api = (page, name) => page.evaluate((n) => window.ccisApp[n](), name);
const onlyFileRequests = (seen) => seen.requests.every((u) => u.startsWith('file:'));
const textOf = (page, sel) => page.$eval(sel, (e) => e.textContent);

// The shipped fixtures list no applied pathway (D-309): an in-memory copy that does is written to the temp folder.
function envelopeFile(name) {
  const e = fx(name, 'envelope');
  e.applied.pathways = [{ id: 'diabetes-ckd.documentation-path', type: 'pathway', version: '0.1.0' }];
  const p = join(tmp, `${name}.envelope.json`);
  writeFileSync(p, JSON.stringify(e));
  return p;
}
async function ready(name) {
  const o = await openPage();
  await pick(o.page, '#market input[type=file]', [DIR], () => window.ccisApp.state().marketLoaded);
  await pick(o.page, '#import input[type=file]', [envelopeFile(name)], () => window.ccisApp.importState().imported);
  const selects = await o.page.$$('#select select');
  await selects[1].select(PATH);
  return o;
}
const runBtn = (page) => page.evaluateHandle(() => [...document.querySelectorAll('#run button')].find((b) => b.textContent.trim() === 'Run'));
async function runIt(name) {
  const o = await ready(name);
  await o.page.waitForFunction(() => window.ccisApp.runState().ready, { timeout: 5000 });
  const time = await o.page.$('#run input[aria-label="Evaluation time"]');
  await time.click({ clickCount: 3 });
  await time.type(fx(name, 'expected').evaluationTime);
  await (await runBtn(o.page)).asElement().click();
  await o.page.waitForFunction(() => window.ccisApp.runState().ran, { timeout: 5000 });
  return o;
}

test('boots under the real CSP and loads the diabetes and CKD folder through the real chooser', OPTS, async () => {
  const { page, seen } = await openPage();
  assert.deepEqual(seen.errors, []);
  assert.deepEqual(await page.evaluate(() => window.__csp), []);
  await pick(page, '#market input[type=file]', [DIR], () => window.ccisApp.state().marketLoaded);
  const s = await api(page, 'state');
  assert.deepEqual([s.marketLoaded, s.refused, s.entries], [true, false, idx.entries.length]);
  assert.equal(idx.entries.length, 7);
  assert.ok(onlyFileRequests(seen), 'a request left the page file');
  await page.close();
});

test('the normal fixture imports, runs, matches the expected file and exports verified', OPTS, async () => {
  const { page, seen } = await runIt('normal-01-targets');
  assert.match(await textOf(page, '#import'), /\d+ accepted, 0 rejected, 0 unmapped, 0 ambiguous, \d+ in total/);
  const run = await api(page, 'runState');
  assert.deepEqual([run.failed, run.refused, run.results], [false, false, 6]);
  const shown = await textOf(page, '#results');
  for (const r of fx('normal-01-targets', 'expected').results) {
    if (r.value?.amount !== undefined) assert.ok(shown.includes(`${r.outputId}: ${r.value.amount}`), r.outputId);
    else if (r.value?.label !== undefined) assert.ok(shown.includes(`${r.outputId}: ${r.value.label}`), r.outputId);
    else assert.ok(shown.includes(`${r.outputId}: No value.`), r.outputId);
  }
  assert.equal((await api(page, 'exportState')).verified, true);
  assert.deepEqual(seen.errors, []);
  assert.ok(onlyFileRequests(seen), 'a request left the page file');
  await page.close();
});

test('a missing kidney context does not read Compatible and Run stays off', OPTS, async () => {
  const { page, seen } = await ready('failure-01-kidney-context-missing');
  assert.match(await textOf(page, '#compat'), /Incompatible/);
  assert.match(await textOf(page, '#compat'), /does not list the element/);
  assert.equal(await (await runBtn(page)).evaluate((b) => b.disabled), true);
  assert.equal((await api(page, 'runState')).ran, false);
  assert.ok(onlyFileRequests(seen), 'a request left the page file');
  await page.close();
});

test('an undeclared creatinine unit gives no converted number; the other results stay', OPTS, async () => {
  const { page, seen } = await runIt('unit-conversion-01-undeclared-unit');
  const shown = await textOf(page, '#results');
  assert.ok(shown.includes('creatinineUmolL: No value.'));
  assert.ok(shown.includes('sampleGap: 150 min') && shown.includes('glucoseMgdL: 90 mg/dL'));
  assert.ok(!/creatinineUmolL: \d/.test(shown));
  assert.deepEqual(seen.errors, []);
  assert.ok(onlyFileRequests(seen), 'a request left the page file');
  await page.close();
});
