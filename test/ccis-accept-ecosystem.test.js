// Row ECO-E14: `node scripts/accept.js --set ecosystem`, the hand-written DM+CKD envelope. Synthetic data only. Not for clinical use.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';

const STEPS = ['app-page', 'import', 'compat', 'run-oracle', 'rerun', 'show'];
const FX = 'ccis/fixtures/ecosystem/dm-ckd-acceptance';
const tmp = mkdtempSync(join(tmpdir(), 'ccis-accept-eco-test-'));
after(() => rmSync(tmp, { recursive: true, force: true }));
const run = (script, ...args) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
const accept = (...args) => run('scripts/accept.js', '--set', 'ecosystem', ...args);
const json = (f) => JSON.parse(readFileSync(f, 'utf8'));

test('1 the ecosystem script passes: six steps in order, PASS line, nothing on stderr', () => {
  const r = accept();
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(r.stderr, '');
  assert.deepEqual(r.stdout.trim().split('\n'), [...STEPS.map((s) => `ok  ${s}`), 'ACCEPTANCE: PASS (6/6)']);
});

test('2 two runs in two processes print the same thing, and the snake mode still passes', () => {
  assert.equal(accept().stdout, accept().stdout);
  assert.match(run('scripts/accept.js').stdout, /^ACCEPTANCE: PASS \(6\/6\)$/m);
});

test('3 every expected output has a hand-calculation line and all six analytics are covered', () => {
  const w = json(`${FX}/case.expected.json`);
  assert.equal(new Set(w.results.map((x) => x.analytic)).size, 6);
  assert.ok(w.results.every((x) => typeof x.how === 'string' && x.how.length > 0));
  assert.ok(w.results.some((x) => x.state === 'indeterminate'));
});

test('4 a changed byte in the market fails the import step with exit 1 and no PASS', () => {
  const copy = join(tmp, 'market');
  cpSync('market-ecosystem', copy, { recursive: true });
  const file = join(copy, 'artefacts/dm.glycaemic-monitoring-gap/0.1.0.json');
  writeFileSync(file, `${readFileSync(file, 'utf8')} `);
  const r = accept('--market', copy);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /^FAIL import: exit \d+ \(M-010\)$/m);
  assert.equal(/PASS/.test(r.stdout), false);
  assert.equal(r.stdout.includes(tmp), false);
});

test('5 a wrong expected value fails the run-oracle step', () => {
  const dir = join(tmp, 'wrong');
  cpSync(FX, dir, { recursive: true });
  const w = json(`${dir}/case.expected.json`);
  w.results.find((x) => x.outputId === 'sinceHba1c').value += 1;
  writeFileSync(`${dir}/case.expected.json`, JSON.stringify(w));
  // The script reads the committed fixture, so check the oracle logic on a copy of the script pointing at the changed folder.
  const src = readFileSync('scripts/accept.js', 'utf8').replace("join(ROOT, ECO ? 'ccis/fixtures/ecosystem/dm-ckd-acceptance'", `join(ROOT, ECO ? ${JSON.stringify(relative(process.cwd(), dir))}`);
  writeFileSync('scripts/.accept-eco-tmp.js', src);
  try {
    const r = run('scripts/.accept-eco-tmp.js', '--set', 'ecosystem');
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /^FAIL run-oracle: output sinceHba1c differs from the hand-calculated value$/m);
  } finally { rmSync('scripts/.accept-eco-tmp.js', { force: true }); }
});

test('6 with no parameters supplied the intervals stay disabled: parameter-not-enabled, nothing invented', () => {
  const out = join(tmp, 'noparams.json');
  const r = run('ccis-cli.js', 'run', '--market', 'market-ecosystem', '--pathway', 'dm-ckd', '--envelope', `${FX}/case.envelope.json`, '--out', out, '--at', '2026-03-10T12:00:00Z');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const rec = json(out);
  for (const id of ['glucoseGap', 'hba1cGap', 'egfrGap', 'creatGap', 'uacrGap', 'pairWindowCheck']) assert.equal(rec.results.find((x) => x.outputId === id).state, 'parameter-not-enabled', id);
  assert.equal(rec.results.find((x) => x.outputId === 'pairSpan').value.amount, 12960);
});

test('7 the envelope carries no identity or narrative and says it is synthetic', () => {
  const e = json(`${FX}/case.envelope.json`);
  assert.deepEqual(e.inclusions, { identity: false, narrative: false, enteredInError: false });
  assert.equal(e.envelope.producer.system, 'synthetic-emr');
  assert.ok(!/patient|name|birth/i.test(JSON.stringify(e.observations)));
});

test('8 the output has no path, time or observation value', () => {
  const r = accept();
  assert.equal(/\d{4}-\d{2}-\d{2}|\/tmp|\b12960\b/.test(r.stdout), false);
});
