// CCIS SIGNING (row G4a, Studio tracker): a detached Ed25519 signature over the canonical market index. Prototype. Synthetic data only. Not for clinical use.
//
// Pure library: no file access, no network, no clock, no randomness (Ed25519 is deterministic; `signedAt` is an input). Keys are passed in as PEM text and
// never stored, logged or put in a refusal. The only import besides committed CCIS modules is `node:crypto`.
//
//   keyIdOf(publicKeyPem)                           -> 'ed25519:<16 hex>' or null
//   signIndex({ market, privateKeyPem, signedAt })  -> { ok: true, signature } | { ok: false, refusal }
//   verifySignature({ market, signature, trusted }) -> { ok: true, keyId, signedAt } | { ok: false, refusal }
//
// WHAT A SIGNATURE DOES AND DOES NOT PROVE. It proves that the holder of a trusted key approved exactly these index bytes (and so every file checksum the
// index lists). It does not prove the content is clinically correct or safe, and it says nothing about who the key holder is beyond the trusted list.

import { createHash, createPrivateKey, createPublicKey, sign, verify } from 'node:crypto';
import { canonicalize, checksumOf } from './ccis-compile.js';
import { indexText, loadMarket } from './ccis-market.js';

export const SIGNATURE_FORMAT = 'ccis-signature/1';
export const SIGN_REFUSALS = [
  { code: 'CCIS-S-001', summary: 'The key is not a usable Ed25519 key.' },
  { code: 'CCIS-S-002', summary: 'signedAt is not a UTC time written as YYYY-MM-DDTHH:MM:SSZ.' },
  { code: 'CCIS-S-003', summary: 'The market is not a valid market.' },
  { code: 'CCIS-S-004', summary: 'The signature is not a ccis-signature/1 object with exactly its members.' },
  { code: 'CCIS-S-005', summary: 'The key id is not in the trusted list.' },
  { code: 'CCIS-S-006', summary: 'The key is revoked.' },
  { code: 'CCIS-S-007', summary: 'The index checksum in the signature is not the checksum of this market index.' },
  { code: 'CCIS-S-008', summary: 'The signature does not verify.' },
  { code: 'CCIS-S-009', summary: 'The trusted list is not a list of keys with a key id, a public key and a status.' },
];
const refuse = (code) => ({ ok: false, refusal: SIGN_REFUSALS.find((r) => r.code === code) });
const MEMBERS = ['algorithm', 'format', 'indexChecksum', 'keyId', 'signature', 'signedAt'];
const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

const goodTime = (t) => typeof t === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(t) && !Number.isNaN(Date.parse(t)) && new Date(t).toISOString().slice(0, 19) + 'Z' === t;
const publicOf = (pem) => { try { const k = createPublicKey(pem); return k.asymmetricKeyType === 'ed25519' ? k : null; } catch { return null; } };
const keyIdOfKey = (k) => `ed25519:${createHash('sha256').update(k.export({ type: 'spki', format: 'der' })).digest('hex').slice(0, 16)}`;
export const keyIdOf = (pem) => { const k = publicOf(pem); return k ? keyIdOfKey(k) : null; };
const payload = ({ indexChecksum, keyId, signedAt }) => Buffer.from(canonicalize({ indexChecksum, keyId, signedAt }).text, 'utf8');
const marketOk = (m) => isObj(m) && isObj(m.index) && Array.isArray(m.index.entries) && isObj(m.files)
  && loadMarket({ indexText: indexText(m), files: m.files }).ok;

export function signIndex({ market, privateKeyPem, signedAt } = {}) {
  let priv; try { priv = createPrivateKey(privateKeyPem); } catch { return refuse('CCIS-S-001'); }
  if (priv.asymmetricKeyType !== 'ed25519') return refuse('CCIS-S-001');
  if (!goodTime(signedAt)) return refuse('CCIS-S-002');
  if (!marketOk(market)) return refuse('CCIS-S-003');
  const keyId = keyIdOfKey(createPublicKey(priv)); const indexChecksum = checksumOf(indexText(market));
  const sig = sign(null, payload({ indexChecksum, keyId, signedAt }), priv).toString('base64');
  return { ok: true, signature: { format: SIGNATURE_FORMAT, keyId, algorithm: 'ed25519', signedAt, indexChecksum, signature: sig } };
}

export function verifySignature({ market, signature, trusted } = {}) {
  if (!isObj(signature) || signature.format !== SIGNATURE_FORMAT || signature.algorithm !== 'ed25519'
    || Object.keys(signature).sort().join() !== MEMBERS.join() || MEMBERS.some((m) => typeof signature[m] !== 'string')) return refuse('CCIS-S-004');
  if (!isObj(trusted) || !Array.isArray(trusted.keys) || !trusted.keys.every((k) => isObj(k) && typeof k.keyId === 'string' && typeof k.publicKeyPem === 'string' && ['active', 'revoked'].includes(k.status))) return refuse('CCIS-S-009');
  const held = trusted.keys.find((k) => k.keyId === signature.keyId);
  if (!held) return refuse('CCIS-S-005');
  if (held.status === 'revoked') return refuse('CCIS-S-006');
  const pub = publicOf(held.publicKeyPem);
  if (!pub || keyIdOfKey(pub) !== held.keyId) return refuse('CCIS-S-001');
  if (!goodTime(signature.signedAt)) return refuse('CCIS-S-002');
  if (!marketOk(market)) return refuse('CCIS-S-003');
  if (checksumOf(indexText(market)) !== signature.indexChecksum) return refuse('CCIS-S-007');
  const good = verify(null, payload(signature), pub, Buffer.from(signature.signature, 'base64'));
  return good ? { ok: true, keyId: signature.keyId, signedAt: signature.signedAt } : refuse('CCIS-S-008');
}
