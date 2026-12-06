import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolveCompatibility } from '../ccis-compat.js';
import { importEnvelope } from '../ccis-import.js';

// Row 5.2e2b: the deprecated and withdrawn warnings name the replacement (A-019). Only the "needs" text changes.
const ex = new URL('../ccis/examples/snake/', import.meta.url);
const fx = new URL('../ccis/fixtures/snake/', import.meta.url);
const read = (u) => JSON.parse(readFileSync(u, 'utf8'));
const exa = (f) => read(new URL(f, ex));
const clone = (x) => JSON.parse(JSON.stringify(x));
const deepFreeze = (x) => { if (x && typeof x === 'object') { Object.values(x).forEach(deepFreeze); Object.freeze(x); } return x; };

const PATHWAY = exa('snake-documentation.pathway.json');
const INTERVAL = exa('snake-interval.analytics.0.1.1.json');
const COMPLETE = exa('snake-completeness.analytics.0.1.1.json');
const HELD = [exa('snake-envenomation.element.json'), PATHWAY, INTERVAL, COMPLETE];
const RUNTIME = { standardMajors: [0], engine: { version: '0.1.0' }, operatorSet: { name: 'ccis-core-ops', majors: [0] }, limits: { maxSteps: 1000, maxDepth: 24, maxOutputBytes: 65536 }, understoodExtensions: [] };
const index = read(new URL('index.json', fx));
const first = index.cases[0];
const envelope = read(new URL(`${first.class}/${first.case}.envelope.json`, fx));
const imported = importEnvelope(envelope, { held: HELD });
assert.equal(imported.ok, true);

const setup = (edit) => {
  const s = { pathway: clone(PATHWAY), held: clone(HELD), context: imported.context, runtime: clone(RUNTIME), request: undefined };
  const m = s.held.find((d) => d.manifest.id === INTERVAL.manifest.id).manifest;
  if (edit) edit(m, s);
  return s;
};
const finding = (r, reason) => r.packages.find((p) => p.ref.id === INTERVAL.manifest.id).checks[5].findings.find((f) => f.reason === reason);
const TARGET = { id: COMPLETE.manifest.id, version: COMPLETE.manifest.version };
const deprecate = (extra) => (m) => { m.status = 'deprecated'; if (extra !== undefined) m.replacedBy = extra; };

test('deprecated with a held replacement names it and says it is held; state stays limited', () => {
  const f = finding(resolveCompatibility(setup(deprecate(TARGET))), 'CMP-6-02');
  assert.equal(f.state, 'limited');
  assert.equal(f.needs, `Move to "${TARGET.id}" ${TARGET.version}. This version is held here.`);
});

test('a replacement that is not held is said not to be held', () => {
  const f = finding(resolveCompatibility(setup(deprecate({ id: 'snake.other', version: '9.9.9' }))), 'CMP-6-02');
  assert.equal(f.needs, 'Move to "snake.other" 9.9.9. This version is not held here.');
});

test('withdrawn with a pointer: CMP-6-01 names it and stays not-met', () => {
  const f = finding(resolveCompatibility(setup((m) => { m.status = 'withdrawn'; m.replacedBy = TARGET; })), 'CMP-6-01');
  assert.equal(f.state, 'not-met');
  assert.equal(f.needs, `Move to "${TARGET.id}" ${TARGET.version}. This version is held here.`);
});

test('no pointer keeps the old text exactly', () => {
  assert.equal(finding(resolveCompatibility(setup(deprecate())), 'CMP-6-02').needs, 'Move to a newer version.');
  const w = finding(resolveCompatibility(setup((m) => { m.status = 'withdrawn'; })), 'CMP-6-01');
  assert.equal(w.needs, 'Use a version with another status.');
});

test('a malformed or self pointer is ignored without throwing', () => {
  for (const bad of [{ id: 5, version: '1.0.0' }, { id: 'x' }, 'text', null, { id: INTERVAL.manifest.id, version: INTERVAL.manifest.version }]) {
    const f = finding(resolveCompatibility(setup(deprecate(bad))), 'CMP-6-02');
    assert.equal(f.needs, 'Move to a newer version.', JSON.stringify(bad));
  }
});

test('a note is shown exactly; one over 200 characters is dropped, the rest kept', () => {
  const ok = finding(resolveCompatibility(setup(deprecate({ ...TARGET, note: 'Use <b>this</b> & more' }))), 'CMP-6-02');
  assert.equal(ok.needs, `Move to "${TARGET.id}" ${TARGET.version}. This version is held here. Note from the author: Use <b>this</b> & more`);
  const long = finding(resolveCompatibility(setup(deprecate({ ...TARGET, note: 'x'.repeat(201) }))), 'CMP-6-02');
  assert.equal(long.needs, `Move to "${TARGET.id}" ${TARGET.version}. This version is held here.`);
});

test('a stray pointer on another status changes nothing', () => {
  const plain = JSON.stringify(resolveCompatibility(setup((m) => { m.status = 'draft'; })));
  const stray = JSON.stringify(resolveCompatibility(setup((m) => { m.status = 'draft'; m.replacedBy = TARGET; })));
  assert.equal(stray, plain);
});

test('frozen input is unchanged, runs are identical, and only the needs text differs from the no-pointer run', () => {
  const s = deepFreeze(setup(deprecate(TARGET)));
  const a = JSON.stringify(resolveCompatibility(s));
  assert.equal(JSON.stringify(resolveCompatibility(s)), a);
  const base = resolveCompatibility(setup(deprecate()));
  const withPtr = JSON.parse(a);
  const strip = (r) => JSON.stringify(r, (k, v) => (k === 'needs' || k === 'needed' ? undefined : v));
  assert.equal(strip(withPtr), strip(base));
  assert.notEqual(finding(withPtr, 'CMP-6-02').needs, finding(base, 'CMP-6-02').needs);
});
