// Row U2.3b: the glossary copy in CCIS. Node only. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { GLOSSARY, lookup, describe } from '../ccis-glossary-data.js';
import { parseGlossary } from '../ccis-glossary.js';

const rd = (p) => readFileSync(p, 'utf8');
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
const source = JSON.parse(rd('ccis-glossary-source.json'));
const STUDIO = process.env.STUDIO_DIR;

test('1 the copies match the hashes in ccis-glossary-source.json', () => {
  assert.equal(source.form, 'ccis-glossary-source/1');
  for (const [file, info] of Object.entries(source.files)) assert.equal(sha(file), info.sha256, `${file} was edited here or the source file is stale`);
  assert.deepEqual(Object.keys(source.files).sort(), ['ccis-glossary.js', 'ccis-glossary.json']);
});

test('2 against a Studio checkout (STUDIO_DIR) the copies are byte for byte equal', { skip: !STUDIO || !existsSync(join(STUDIO ?? '', 'glossary.json')) }, () => {
  for (const [file, info] of Object.entries(source.files)) assert.equal(sha(file), sha(join(STUDIO, info.from)), `${file} differs from Studio ${info.from}`);
});

test('3 the data loads, is draft, and a term can be looked up by term, alias or plain name', () => {
  assert.equal(GLOSSARY.status, 'draft-unreviewed');
  assert.equal(GLOSSARY.entries.length, 17);
  assert.equal(lookup(GLOSSARY, 'Run-Record').plain, 'analysis result');
  assert.equal(lookup(GLOSSARY, 'fingerprint').term, 'checksum');
  assert.equal(lookup(GLOSSARY, 'nothing'), undefined);
  assert.equal(describe(GLOSSARY, 'blocker').title, 'problem to fix first');
});

test('4 hostile glossary text stays inert text and a bad file is refused', () => {
  const e = { term: 'a', aliases: [], plain: '<img src=x onerror=alert(1)>', meaning: 'a\u0000b', example: 'e', seeAlso: [], keepInAdvanced: false };
  const r = parseGlossary({ format: 'vibe-rounds-glossary/1', status: 'x', entries: [e] });
  assert.equal(r.entries[0].plain, '<img src=x onerror=alert(1)>');
  assert.equal(r.entries[0].meaning, 'a b');
  assert.ok(parseGlossary({ format: 'wrong', entries: [e] }).errors);
});

test('5 the new modules import only each other and the JSON, and use no DOM, storage, network or clock', () => {
  const strip = (f) => rd(f).replace(/\/\/.*$/gm, '');
  assert.deepEqual([...strip('ccis-glossary.js').matchAll(/^import\s/gm)], []);
  assert.deepEqual([...strip('ccis-glossary-data.js').matchAll(/^import .* from '([^']*)'/gm)].map((m) => m[1]), ['./ccis-glossary.json', './ccis-glossary.js']);
  for (const f of ['ccis-glossary.js', 'ccis-glossary-data.js']) assert.doesNotMatch(strip(f), /\bdocument\b|\bwindow\b|\bfetch\(|localStorage|Date\.now|new Date|Math\.random|node:/, f);
});
