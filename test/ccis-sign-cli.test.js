// Row G4b (Studio tracker): the signing command line. Keys are throwaway, in OS temp folders. Synthetic data only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, statSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { main } from '../ccis-sign-cli.js';
import { keyIdOf } from '../ccis-sign.js';

const root = mkdtempSync(join(tmpdir(), 'g4b-'));
const tmp = (n) => join(root, n);
const LOG = [];
const run = (...a) => { const o = { code: 0, out: [], err: [] }; o.code = main(a, { out: (s) => o.out.push(s), err: (s) => o.err.push(s) }); LOG.push(...o.out, ...o.err); return o; };
const AT = '2026-11-30T06:00:00Z';
const market = (n) => { cpSync(new URL('../market/', import.meta.url), tmp(n), { recursive: true }); return tmp(n); };
const trusted = (pubFile, status = 'active') => { const pem = readFileSync(pubFile, 'utf8'); const f = tmp(`t-${Math.random()}.json`); writeFileSync(f, JSON.stringify({ keys: [{ keyId: keyIdOf(pem), publicKeyPem: pem, status }] })); return f; };
run('keygen', '--out-dir', tmp('keys')); const PRIV = tmp('keys/signing-private.pem'); const PUB = tmp('keys/signing-public.pem');
test.after(() => rmSync(root, { recursive: true, force: true }));

test('1. keygen writes both files and prints the key id of the public file; the private file is 0600', () => {
  const r = run('keygen', '--out-dir', tmp('keys2')); assert.equal(r.code, 0);
  assert.equal(r.out[0], `key id ${keyIdOf(readFileSync(tmp('keys2/signing-public.pem'), 'utf8'))}`);
  if (process.platform === 'win32') console.log('mode check skipped on Windows'); else assert.equal(statSync(tmp('keys2/signing-private.pem')).mode & 0o777, 0o600);
});
test('2. keygen inside a git work tree is refused; an existing key is not overwritten', () => {
  mkdirSync(tmp('wt/.git'), { recursive: true });
  assert.equal(run('keygen', '--out-dir', tmp('wt/keys')).code, 2); assert.deepEqual(readdirSync(tmp('wt')), ['.git']);
  const before = readFileSync(PRIV, 'utf8'); assert.equal(run('keygen', '--out-dir', tmp('keys')).code, 2); assert.equal(readFileSync(PRIV, 'utf8'), before);
});
test('3. sign then verify on a copy of the committed market exits 0', () => {
  const m = market('m3'); assert.equal(run('sign', '--market', m, '--key', PRIV, '--at', AT).code, 0);
  const v = run('verify', '--market', m, '--trusted', trusted(PUB), '--json'); assert.equal(v.code, 0); assert.equal(JSON.parse(v.out[0]).signedAt, AT);
});
test('4. signing twice gives identical bytes; a different time over an existing file exits 2 and leaves it', () => {
  const m = market('m4'); run('sign', '--market', m, '--key', PRIV, '--at', AT); const a = readFileSync(join(m, 'index.sig.json'), 'utf8');
  assert.equal(run('sign', '--market', m, '--key', PRIV, '--at', AT).code, 0); assert.equal(readFileSync(join(m, 'index.sig.json'), 'utf8'), a);
  assert.equal(run('sign', '--market', m, '--key', PRIV, '--at', '2026-12-01T06:00:00Z').code, 2); assert.equal(readFileSync(join(m, 'index.sig.json'), 'utf8'), a);
});
test('5. verify after an edit: a file gives S-003, a market with one entry fewer gives S-007', () => {
  const m = market('m5'); run('sign', '--market', m, '--key', PRIV, '--at', AT); const t = trusted(PUB);
  const idx = JSON.parse(readFileSync(join(m, 'index.json'), 'utf8')); const last = idx.entries[idx.entries.length - 1];
  const keep = readFileSync(join(m, last.path), 'utf8'); writeFileSync(join(m, last.path), keep.replace('"', '" '));
  const a = run('verify', '--market', m, '--trusted', t); assert.equal(a.code, 1); assert.match(a.err[0], /CCIS-S-003/);
  writeFileSync(join(m, last.path), keep); rmSync(join(m, last.path)); idx.entries.pop(); writeFileSync(join(m, 'index.json'), `${JSON.stringify(idx)}\n`);
  const b = run('verify', '--market', m, '--trusted', t); assert.equal(b.code, 1); assert.match(b.err[0], /CCIS-S-007/);
});
test('6. verify with a revoked key gives S-006; with no trusted key, S-005', () => {
  const m = market('m6'); run('sign', '--market', m, '--key', PRIV, '--at', AT);
  assert.match(run('verify', '--market', m, '--trusted', trusted(PUB, 'revoked')).err[0], /CCIS-S-006/);
  const other = tmp('keys3'); run('keygen', '--out-dir', other); assert.match(run('verify', '--market', m, '--trusted', trusted(join(other, 'signing-public.pem'))).err[0], /CCIS-S-005/);
});
test('7. usage errors exit 2', () => {
  const m = market('m7'); const wt = tmp('wt/k.pem'); writeFileSync(wt, readFileSync(PRIV));
  for (const a of [['sign', '--market', m, '--key', PRIV], ['sign', '--market', m, '--key', PRIV, '--at', 'yesterday'], ['sign', '--market', tmp('none'), '--key', PRIV, '--at', AT], ['frobnicate'], ['sign', '--market', m, '--key', wt, '--at', AT], []]) assert.equal(run(...a).code, 2, a.join(' '));
});
test('8. no private key text anywhere except its own file', () => {
  const pem = readFileSync(PRIV, 'utf8').split('\n')[1]; assert.ok(pem.length > 20);
  assert.ok(!LOG.join('\n').includes(pem));
  for (const d of ['m3', 'm4', 'm5', 'm6']) for (const f of readdirSync(tmp(d))) if (f.endsWith('.json')) assert.ok(!readFileSync(join(tmp(d), f), 'utf8').includes(pem));
});
