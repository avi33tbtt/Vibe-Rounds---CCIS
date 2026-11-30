// Row G4a (Studio tracker): the pure signing module. Keys are throwaway, made in this test. Synthetic data only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generateKeyPairSync } from 'node:crypto';
import { loadMarket } from '../ccis-market.js';
import { SIGN_REFUSALS, SIGNATURE_FORMAT, keyIdOf, signIndex, verifySignature } from '../ccis-sign.js';

const dir = new URL('../market/', import.meta.url);
const indexText = readFileSync(new URL('index.json', dir), 'utf8');
const files = Object.fromEntries(JSON.parse(indexText).entries.map((e) => [e.path, readFileSync(new URL(e.path, dir), 'utf8')]));
const loaded = loadMarket({ indexText, files }); assert.ok(loaded.ok, 'the committed market loads');
const MARKET = loaded.market;
const clone = (x) => JSON.parse(JSON.stringify(x));
const pems = () => { const k = generateKeyPairSync('ed25519'); return { priv: k.privateKey.export({ type: 'pkcs8', format: 'pem' }), pub: k.publicKey.export({ type: 'spki', format: 'pem' }) }; };
const A = pems(); const B = pems(); const AT = '2026-11-30T06:00:00Z';
const trust = (...ks) => ({ keys: ks.map(([p, status = 'active']) => ({ keyId: keyIdOf(p.pub), publicKeyPem: p.pub, status })) });
const sign = (o = {}) => signIndex({ market: MARKET, privateKeyPem: A.priv, signedAt: AT, ...o });
const code = (r) => { assert.equal(r.ok, false); return r.refusal.code; };

test('1. sign then verify with the trusted active key', () => {
  const s = sign(); assert.ok(s.ok); assert.equal(s.signature.format, SIGNATURE_FORMAT);
  const v = verifySignature({ market: MARKET, signature: s.signature, trusted: trust([A]) });
  assert.deepEqual(v, { ok: true, keyId: keyIdOf(A.pub), signedAt: AT });
});
test('2. same input gives a byte-identical signature', () => assert.equal(JSON.stringify(sign().signature), JSON.stringify(sign().signature)));
test('3. a different market (one entry fewer) is refused: the index checksum differs', () => {
  const s = sign().signature; const m = clone(MARKET); const gone = m.index.entries.pop(); delete m.files[gone.path];
  assert.equal(code(verifySignature({ market: m, signature: s, trusted: trust([A]) })), 'CCIS-S-007');
});
test('4. signedAt is covered: changing it in the signature object is refused', () => {
  const s = clone(sign().signature); s.signedAt = '2026-12-01T06:00:00Z';
  assert.equal(code(verifySignature({ market: MARKET, signature: s, trusted: trust([A]) })), 'CCIS-S-008');
});
test('5. a key not trusted, a revoked key, a key id that does not match its key', () => {
  const s = sign().signature;
  assert.equal(code(verifySignature({ market: MARKET, signature: s, trusted: trust([B]) })), 'CCIS-S-005');
  assert.equal(code(verifySignature({ market: MARKET, signature: s, trusted: trust([A, 'revoked']) })), 'CCIS-S-006');
  const t = trust([A]); t.keys[0].publicKeyPem = B.pub;
  assert.equal(code(verifySignature({ market: MARKET, signature: s, trusted: t })), 'CCIS-S-001');
});
test('6. bad signedAt, a non-Ed25519 key, an unknown format: each its own code, no key or signature text in a refusal', () => {
  const rsa = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({ type: 'pkcs8', format: 'pem' });
  const out = [sign({ signedAt: '2026-11-30 06:00' }), sign({ signedAt: '2026-02-31T06:00:00Z' }), sign({ privateKeyPem: rsa }), sign({ privateKeyPem: 'nope' })];
  assert.deepEqual(out.map(code), ['CCIS-S-002', 'CCIS-S-002', 'CCIS-S-001', 'CCIS-S-001']);
  const s = clone(sign().signature); s.format = 'ccis-signature/2';
  const r = verifySignature({ market: MARKET, signature: s, trusted: trust([A]) });
  assert.equal(code(r), 'CCIS-S-004'); assert.ok(!JSON.stringify([out, r]).match(/BEGIN|PRIVATE|ccis-signature\/2/));
  assert.ok(SIGN_REFUSALS.every((x) => /^CCIS-S-\d{3}$/.test(x.code)));
});
test('7. the order of entries in the market does not change the signed text', () => {
  const m = clone(MARKET); m.index.entries.reverse();
  assert.equal(JSON.stringify(signIndex({ market: m, privateKeyPem: A.priv, signedAt: AT }).signature), JSON.stringify(sign().signature));
});
test('8. hostile input is refused and not echoed', () => {
  const m = clone(MARKET); m.index.entries[0].id = '<img src=x onerror=alert(1)>';
  const big = 'Z'.repeat(5000); const s = clone(sign().signature); s.signature = big;
  const rs = [sign({ market: m }), sign({ signedAt: big }), verifySignature({ market: MARKET, signature: s, trusted: trust([A]) })];
  assert.deepEqual(rs.map(code), ['CCIS-S-003', 'CCIS-S-002', 'CCIS-S-008']);
  assert.ok(!JSON.stringify(rs).includes('onerror') && !JSON.stringify(rs).includes(big));
});
