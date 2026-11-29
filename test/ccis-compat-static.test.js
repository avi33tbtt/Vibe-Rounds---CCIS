import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolveCompatibility, resolveStaticCompat } from '../ccis-compat.js';
import { importEnvelope } from '../ccis-import.js';

// Prototype. Synthetic data only. Not for clinical use. Ecosystem row E1 (ED-130).
const ex = new URL('../ccis/examples/snake/', import.meta.url);
const fx = new URL('../ccis/fixtures/snake/', import.meta.url);
const read = (u) => JSON.parse(readFileSync(u, 'utf8'));
const exa = (f) => read(new URL(f, ex));
const clone = (x) => JSON.parse(JSON.stringify(x));
const deepFreeze = (x) => { if (x && typeof x === 'object') { Object.values(x).forEach(deepFreeze); Object.freeze(x); } return x; };

const ELEMENT = exa('snake-envenomation.element.json');
const PATHWAY = exa('snake-documentation.pathway.json');
const INTERVAL = exa('snake-interval.analytics.0.1.1.json');
const COMPLETE = exa('snake-completeness.analytics.0.1.1.json');
const HELD = [ELEMENT, PATHWAY, INTERVAL, COMPLETE];
const RUNTIME = { standardMajors: [0], engine: { version: '0.1.0' }, operatorSet: { name: 'ccis-core-ops', majors: [0] }, limits: { maxSteps: 1000, maxDepth: 24, maxOutputBytes: 65536 }, understoodExtensions: [] };
const index = read(new URL('index.json', fx));
const c0 = index.cases.find((c) => c.case === 'normal-01-all-enabled');
const CONTEXT = (() => { const r = importEnvelope(read(new URL(`${c0.class}/${c0.case}.envelope.json`, fx)), { held: HELD }); assert.equal(r.ok, true); return r.context; })();

const setup = (over = {}) => ({ pathway: clone(PATHWAY), held: clone(HELD), runtime: clone(RUNTIME), request: undefined, ...over });
const run = (s) => resolveStaticCompat(s);
const all = (r) => [r.pathway, ...r.packages];
const reasons = (e) => e.checks.flatMap((c) => c.findings.map((f) => f.reason));

test('1: both packages held: pathway and packages compatible, check 4 not assessed, no data wording, no policy', () => {
  const r = run(setup());
  assert.equal(r.packages.length, 2);
  for (const e of all(r)) {
    assert.equal(e.outcome, 'compatible');
    assert.equal(e.checks[3].state, 'not-assessed');
    assert.equal(e.checks[3].name, 'data-readiness');
    assert.deepEqual(e.missingData, []);
    assert.equal('policy' in e, false);
    assert.equal(reasons(e).some((x) => x.startsWith('CMP-4-')), false);
  }
});

test('2: the full result for the same input is unchanged: needs-data for the packages, with a policy', () => {
  const full = resolveCompatibility({ ...setup(), context: null });
  for (const p of full.packages) { assert.equal(p.outcome, 'needs-data'); assert.ok(p.policy); assert.ok(reasons(p).includes('CMP-4-01')); }
});

test('3: an optional package not held: pathway compatible-with-limitations (CMP-1-07), no data wording', () => {
  const s = setup(); s.held = s.held.filter((d) => d.manifest.id !== 'snake.clotting-documentation-completeness');
  const r = run(s);
  assert.equal(r.pathway.outcome, 'compatible-with-limitations');
  assert.ok(reasons(r.pathway).includes('CMP-1-07'));
  assert.equal(r.pathway.checks[3].state, 'not-assessed');
});

test('4: the element not held: incompatible (CMP-1-01)', () => {
  const s = setup(); s.held = s.held.filter((d) => d.manifest.type !== 'contextual-element');
  const r = run(s);
  assert.equal(r.pathway.outcome, 'incompatible');
  assert.ok(reasons(r.pathway).includes('CMP-1-01'));
});

test('5: pathway status rejected: not-eligible (CMP-6-01)', () => {
  const s = setup(); s.pathway.manifest.status = 'rejected';
  const r = run(s);
  assert.equal(r.pathway.outcome, 'not-eligible');
  assert.ok(reasons(r.pathway).includes('CMP-6-01'));
});

test('6: engine version outside a package range: that package incompatible (CMP-5-01)', () => {
  const s = setup(); s.held.find((d) => d.manifest.id === 'snake.bite-to-antivenom-interval').manifest.requires = { engine: '^1.0.0' };
  const r = run(s);
  const p = r.packages.find((x) => x.ref.id === 'snake.bite-to-antivenom-interval');
  assert.equal(p.outcome, 'incompatible');
  assert.ok(reasons(p).includes('CMP-5-01'));
  assert.equal(p.checks[3].state, 'not-assessed');
});

test('7: a context passed by mistake is ignored', () => {
  const a = JSON.stringify(run(setup()));
  const b = JSON.stringify(run(setup({ context: clone(CONTEXT) })));
  assert.equal(a, b);
});

test('8: frozen input, run twice, byte-identical; result form is static', () => {
  const s = deepFreeze(setup());
  const a = JSON.stringify(run(s));
  const b = JSON.stringify(run(s));
  assert.equal(a, b);
  assert.equal(JSON.parse(a).resultForm, 'ccis-compatibility-static/1');
});
