// SIGNING COMMAND LINE (row G4b, Studio tracker): the only file that reads or writes files for signing. Prototype. Synthetic data only. Not for clinical use.
//
//   node ccis-sign-cli.js keygen --out-dir <dir>
//   node ccis-sign-cli.js sign   --market <dir> --key <private.pem> --at <YYYY-MM-DDTHH:MM:SSZ> [--out <file>]
//   node ccis-sign-cli.js verify --market <dir> --trusted <trusted-keys.json> [--sig <file>] [--json]
//
// Exit codes: 0 done, 1 refused by a CCIS-S- rule (nothing written), 2 usage error, unreadable file or a file that would be overwritten.
// A key file may not be inside a git work tree. The private key text is never printed and never put in a message.

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { generateKeyPairSync } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { canonicalize } from './ccis-compile.js';
import { loadMarket } from './ccis-market.js';
import { keyIdOf, signIndex, verifySignature } from './ccis-sign.js';

const USAGE = 'usage: node ccis-sign-cli.js keygen --out-dir <dir> | sign --market <dir> --key <file> --at <UTC time> [--out <file>] | verify --market <dir> --trusted <file> [--sig <file>] [--json]';
class Usage extends Error {}
const FLAGS = { keygen: ['--out-dir'], sign: ['--market', '--key', '--at', '--out'], verify: ['--market', '--trusted', '--sig'] };

function parse(cmd, args) {
  const o = {}; const known = FLAGS[cmd];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--json' && cmd === 'verify') o.json = true;
    else if (known.includes(args[i]) && i + 1 < args.length) o[args[i].slice(2)] = args[++i];
    else throw new Usage(USAGE);
  }
  return o;
}
const insideWorkTree = (p) => { for (let d = resolve(p); ; d = dirname(d)) { if (existsSync(join(d, '.git'))) return true; if (dirname(d) === d) return false; } };
const readText = (p, what) => { try { return readFileSync(p, 'utf8'); } catch { throw new Usage(`The ${what} file cannot be read.`); } };
const readJson = (p, what) => { try { return JSON.parse(readText(p, what)); } catch (e) { if (e instanceof Usage) throw e; throw new Usage(`The ${what} file is not JSON.`); } };
function readMarket(dir) {
  if (!dir) throw new Usage(USAGE);
  const indexText = readText(join(dir, 'index.json'), 'market index'); let entries;
  try { entries = JSON.parse(indexText).entries; } catch { throw new Usage('The market index is not JSON.'); }
  const files = {}; for (const e of Array.isArray(entries) ? entries : []) if (e && typeof e.path === 'string' && !e.path.includes('..')) files[e.path] = readText(join(dir, e.path), 'market');
  return { indexText, files };
}
const refusal = (r, io) => { io.err(`refused ${r.refusal.code}: ${r.refusal.summary}`); return 1; };

function keygen(o, io) {
  if (!o['out-dir']) throw new Usage(USAGE);
  if (insideWorkTree(o['out-dir'])) throw new Usage('Keys may not be made inside a git work tree.');
  const priv = join(o['out-dir'], 'signing-private.pem'); const pub = join(o['out-dir'], 'signing-public.pem');
  if (existsSync(priv) || existsSync(pub)) throw new Usage('A key file is already there and is not overwritten.');
  const k = generateKeyPairSync('ed25519'); const pubPem = k.publicKey.export({ type: 'spki', format: 'pem' });
  mkdirSync(o['out-dir'], { recursive: true });
  writeFileSync(priv, k.privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600, flag: 'wx' }); writeFileSync(pub, pubPem, { flag: 'wx' });
  io.out(`key id ${keyIdOf(pubPem)}`); return 0;
}
function signCmd(o, io) {
  if (!o.market || !o.key || !o.at) throw new Usage(USAGE);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(o.at) || Number.isNaN(Date.parse(o.at))) throw new Usage('--at must be a UTC time like 2026-11-30T06:00:00Z.');
  if (insideWorkTree(o.key)) throw new Usage('A signing key may not be read from inside a git work tree.');
  const privateKeyPem = readText(o.key, 'key'); const m = loadMarket(readMarket(o.market));
  if (!m.ok) throw new Usage('The market folder is not a valid market.');
  const s = signIndex({ market: m.market, privateKeyPem, signedAt: o.at }); if (!s.ok) return refusal(s, io);
  const text = `${canonicalize(s.signature).text}\n`; const out = o.out || join(o.market, 'index.sig.json');
  if (existsSync(out) && readFileSync(out, 'utf8') !== text) throw new Usage('A different signature file is already there and is not overwritten.');
  writeFileSync(out, text); io.out(`signed ${s.signature.keyId} ${o.at}`); return 0;
}
function verifyCmd(o, io) {
  if (!o.market || !o.trusted) throw new Usage(USAGE);
  const m = loadMarket(readMarket(o.market)); const signature = readJson(o.sig || join(o.market, 'index.sig.json'), 'signature'); const trusted = readJson(o.trusted, 'trusted keys');
  const r = m.ok ? verifySignature({ market: m.market, signature, trusted }) : { ok: false, refusal: { code: 'CCIS-S-003', summary: 'The market is not a valid market.' } };
  if (!r.ok) return refusal(r, io);
  io.out(o.json ? JSON.stringify({ ok: true, keyId: r.keyId, signedAt: r.signedAt }) : `verified ${r.keyId} ${r.signedAt}`); return 0;
}

export function main(argv = process.argv.slice(2), io = { out: console.log, err: console.error }) {
  try {
    const cmd = argv[0]; if (!FLAGS[cmd]) throw new Usage(USAGE);
    const o = parse(cmd, argv.slice(1));
    return { keygen, sign: signCmd, verify: verifyCmd }[cmd](o, io);
  } catch (e) { if (e instanceof Usage) { io.err(e.message); return 2; } throw e; }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main();
