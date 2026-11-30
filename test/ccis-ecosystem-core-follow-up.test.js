// Row 5.2c0: core.follow-up. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { validateArtefact } from '../ccis-validator.js';
import { compareRoutes } from '../ccis-compile.js';
import { ELEMENT, build } from '../scripts/build-ecosystem-core-follow-up.js';
import { ELEMENTS } from '../scripts/build-ecosystem-core-measures.js';
import { text } from '../scripts/build-ecosystem-terms.js';

const dir = new URL('../ccis/examples/ecosystem/', import.meta.url);
const raw = () => readFileSync(new URL('core.follow-up.element.json', dir), 'utf8');
const doc = () => JSON.parse(raw());
const E_A = ['absent', 'unknown', 'not-collected', 'not-applicable', 'entered-in-error'];

test('1 file equals the script output, checksum pinned', () => {
  assert.equal(raw(), text(build()));
  assert.equal(createHash('sha256').update(raw()).digest('hex'), 'c2ac001ae7f0485962098d6afbe429e98e1075b6bf3e0d1b74f4385e6bf6a509');
});

test('2 validator passes with no diagnostics', () => {
  assert.deepEqual(validateArtefact(doc()).diagnostics.filter((x) => x.severity === 'error'), []);
});

test('3 SDK route equals the file route', () => {
  assert.equal(compareRoutes([{ name: 'json', input: raw() }, { name: 'code', input: build() }]).identical, true);
});

test('4 two fields with the stated types and cardinality', () => {
  const f = doc().fields;
  assert.deepEqual(f.map((x) => [x.key, x.type]), [['followUpDueTime', 'datetime'], ['followUpArranged', 'boolean']]);
  assert.ok(f.every((x) => x.cardinality.min === 0 && x.cardinality.max === 1));
});

test('5 epistemic list equals arrivalTime', () => {
  const arrival = JSON.parse(readFileSync(new URL('core.event-times.element.json', dir), 'utf8')).fields.find((x) => x.key === 'arrivalTime');
  for (const x of doc().fields) assert.deepEqual(x.epistemic, arrival.epistemic);
  assert.deepEqual(arrival.epistemic, E_A);
});

test('6 no number, default, interval or schedule anywhere', () => {
  const s = raw();
  assert.ok(!/"(default|interval|schedule|allowedRange|value)"/.test(s));
  assert.ok(!/[0-9]+ ?(day|week|month|hour)/i.test(s));
  assert.ok(!/units|concept|ownedBy/.test(JSON.stringify(doc().fields)));
});

test('7 the word due appears only in the key and the label', () => {
  const s = raw().replace(/followUpDueTime/g, '');
  assert.ok(!/\bdue\b/i.test(s));
});

test('8 rebuild is byte identical and the id is new', () => {
  assert.equal(text(build()), text(build()));
  assert.ok(!ELEMENTS.some((e) => e.id === ELEMENT.id));
  assert.equal(readdirSync(dir).filter((n) => n.startsWith('core.follow-up.')).length, 1);
});
