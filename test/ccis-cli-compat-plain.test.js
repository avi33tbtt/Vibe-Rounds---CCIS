// Row U1.5b: `compat --json` carries the plain-words sentences, and `--plain` prints them. Prototype. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { importEnvelope } from '../ccis-import.js';
import { resolveCompatibility } from '../ccis-compat.js';
import { CLI_RUNTIME } from '../ccis-cli-flow.js';
import { heldFromMarket } from '../ccis-app-import-report.js';
import { compatSentences } from '../ccis-compat-words.js';

const ENV = 'ccis/fixtures/snake/boundary/boundary-01-edge-inside.envelope.json';
const PATHWAY = 'snake.documentation-path';
const index = JSON.parse(readFileSync('market/index.json', 'utf8'));
const files = Object.fromEntries(index.entries.map((e) => [e.path, readFileSync(`market/${e.path}`, 'utf8')]));
const held = heldFromMarket({ index, files });
const cli = (extra) => spawnSync(process.execPath, ['ccis-cli.js', 'compat', '--envelope', ENV, '--market', 'market', '--pathway', PATHWAY, ...extra], { encoding: 'utf8' });

const direct = () => {
  const e = index.entries.find((x) => x.type === 'pathway' && x.id === PATHWAY);
  const context = importEnvelope(JSON.parse(readFileSync(ENV, 'utf8')), { held }).context;
  return compatSentences(resolveCompatibility({ pathway: JSON.parse(files[e.path]), held, context, runtime: CLI_RUNTIME, request: { mode: 'preview' } })).map((x) => x.text);
};

test('--json adds `sentences`, equal to the shared function run on the same inputs', () => {
  const r = cli(['--json']);
  assert.equal(r.status, 0, r.stderr);
  const j = JSON.parse(r.stdout);
  assert.deepEqual(j.sentences, direct());
  assert.ok(j.sentences.length > 0);
  assert.ok(j.entries.length === 3 && Array.isArray(j.banners));
});

test('the default output is unchanged: three packages and the banner, no sentences', () => {
  const r = cli([]);
  assert.equal(r.status, 0);
  assert.equal(r.stdout.trim().split('\n').length, 4);
});

test('--plain prints the same sentences after the banner, one per line', () => {
  const r = cli(['--plain']);
  assert.equal(r.status, 0);
  const lines = r.stdout.trim().split('\n');
  assert.deepEqual(lines.slice(4), direct());
});
