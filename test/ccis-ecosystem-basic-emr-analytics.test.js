// Row E12a: the pathway basic-emr lists its analytics. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateArtefact } from '../ccis-validator.js';
import { resolveStaticCompat } from '../ccis-compat.js';
import { SPEC, ELEMENT_IDS, VITALS_ANALYTICS, build } from '../scripts/build-ecosystem-basic-emr.js';
import { text } from '../scripts/build-ecosystem-terms.js';

const read = (n) => readFileSync(new URL(`../ccis/examples/ecosystem/${n}`, import.meta.url), 'utf8');
const pathway = () => JSON.parse(read('basic-emr.pathway.json'));
const analytic = () => JSON.parse(read(`${VITALS_ANALYTICS}.analytics.json`));
const elements = () => ELEMENT_IDS.map((id) => JSON.parse(read(`${id}.element.json`)));
const walk = (v, fn) => { fn(v); if (Array.isArray(v)) v.forEach((x) => walk(x, fn)); else if (v && typeof v === 'object') Object.values(v).forEach((x) => walk(x, fn)); };
const RUNTIME = { standardMajors: [0], engine: { version: '0.2.0' }, operatorSet: { name: 'ccis-core-ops', majors: [0] }, limits: { maxSteps: 1000, maxDepth: 24, maxOutputBytes: 65536 }, understoodExtensions: [] };

test('E12a: the list is exactly one optional entry that matches the analytics file', () => {
  const p = pathway();
  const a = analytic();
  assert.deepEqual(p.analytics, [{ ref: { id: a.manifest.id, range: '^0.1.0', type: 'analytics-package' }, requirement: 'optional' }]);
  assert.equal(a.manifest.version, '0.1.0');
  assert.deepEqual(p.manifest.references.filter((r) => r.type === 'analytics-package'), [{ id: a.manifest.id, type: 'analytics-package', version: a.manifest.version }]);
});

test('E12a: validates with the six elements and the analytics known; every layer passes', () => {
  const r = validateArtefact(pathway(), { known: [...elements(), analytic()] });
  assert.deepEqual(r.diagnostics.filter((d) => d.severity === 'error'), []);
  for (const [layer, v] of Object.entries(r.layers)) assert.equal(v.outcome, 'passed', layer);
});

test('E12a: without the analytics known the reference is reported, not assumed', () => {
  const r = validateArtefact(pathway(), { known: elements() });
  const hits = r.diagnostics.filter((d) => d.path === '/analytics/0/ref');
  assert.equal(hits.length, 1);
  assert.match(hits[0].message, /not among the known artefacts/);
});

test('E12a: every element the analytics reads is an element of the pathway', () => {
  const p = pathway();
  const ids = new Set(p.elements.map((e) => e.id));
  const used = analytic().inputs.map((i) => i.element);
  assert.ok(used.length > 0);
  for (const e of used) assert.ok(ids.has(e), e);
});

test('E12a: static compatibility of the pathway with the analytics reports compatible, data not assessed', () => {
  const held = [...elements(), analytic(), pathway()];
  const r = resolveStaticCompat({ pathway: pathway(), held, runtime: RUNTIME });
  assert.equal(r.packages.length, 1);
  for (const e of [r.pathway, ...r.packages]) {
    assert.equal(e.outcome, 'compatible');
    assert.equal(e.checks[3].state, 'not-assessed');
    assert.equal('policy' in e, false);
  }
});

test('E12a: with the analytics not held, the pathway is compatible with limitations, not a failure', () => {
  const held = [...elements(), pathway()];
  const r = resolveStaticCompat({ pathway: pathway(), held, runtime: RUNTIME });
  assert.equal(r.packages[0].requirement, 'optional');
  assert.equal(r.packages[0].outcome, 'incompatible');
  assert.equal(r.pathway.outcome, 'compatible-with-limitations');
});

test('E12a: the file equals the script output; nothing else in the pathway changed', () => {
  assert.equal(read('basic-emr.pathway.json'), text(build()));
  const p = pathway();
  assert.deepEqual(p.elements.map((e) => e.id), ELEMENT_IDS);
  assert.deepEqual(Object.keys(SPEC.entryForm.sections), ['0', '1', '2']);
  assert.equal(p.manifest.version, '0.1.0');
  for (const k of ['contexts', 'rules', 'nodes', 'transitions', 'timing']) assert.ok(!(k in p), k);
});

test('E12a: no number in the analytics entry, no markup or link in any text', () => {
  const p = pathway();
  walk(p.analytics, (v) => { assert.notEqual(typeof v, 'number'); });
  walk(p, (v) => { if (typeof v === 'string') assert.doesNotMatch(v, /[<>]|https?:/); });
});
