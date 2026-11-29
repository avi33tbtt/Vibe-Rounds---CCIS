// Row E12b: the pathways dm and ckd list their analytics. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateArtefact } from '../ccis-validator.js';
import { resolveStaticCompat } from '../ccis-compat.js';
import { VITALS_ANALYTICS } from '../scripts/build-ecosystem-basic-emr.js';
import * as dmS from '../scripts/build-ecosystem-dm-pathway.js';
import * as ckdS from '../scripts/build-ecosystem-ckd-pathway.js';
import { text } from '../scripts/build-ecosystem-terms.js';

const read = (n) => readFileSync(new URL(`../ccis/examples/ecosystem/${n}`, import.meta.url), 'utf8');
const walk = (v, fn) => { fn(v); if (Array.isArray(v)) v.forEach((x) => walk(x, fn)); else if (v && typeof v === 'object') Object.values(v).forEach((x) => walk(x, fn)); };
const RUNTIME = { standardMajors: [0], engine: { version: '0.2.0' }, operatorSet: { name: 'ccis-core-ops', majors: [0] }, limits: { maxSteps: 1000, maxDepth: 24, maxOutputBytes: 65536 }, understoodExtensions: [] };
const SETS = [
  { name: 'dm', s: dmS, own: ['dm.glycaemic-documentation-completeness', 'dm.glycaemic-monitoring-gap'] },
  { name: 'ckd', s: ckdS, own: ['ckd.kidney-function-completeness', 'ckd.kidney-function-monitoring-gap'] },
];
const load = ({ name, s }) => {
  const pathway = JSON.parse(read(`${name}.pathway.json`));
  const elements = s.ELEMENT_IDS.map((id) => JSON.parse(read(`${id}.element.json`)));
  const analytics = s.ANALYTICS_IDS.map((id) => JSON.parse(read(`${id}.analytics.json`)));
  return { pathway, elements, analytics };
};

test('E12b: each list is the vitals analytic plus the pathway\'s own two, all optional, matching the analytics files', () => {
  for (const x of SETS) {
    const { pathway, analytics } = load(x);
    assert.deepEqual(x.s.ANALYTICS_IDS, [VITALS_ANALYTICS, ...x.own], x.name);
    assert.deepEqual(pathway.analytics, analytics.map((a) => ({ ref: { id: a.manifest.id, range: '^0.1.0', type: 'analytics-package' }, requirement: 'optional' })), x.name);
    assert.deepEqual(pathway.manifest.references.filter((r) => r.type === 'analytics-package'), analytics.map((a) => ({ id: a.manifest.id, type: 'analytics-package', version: a.manifest.version })), x.name);
  }
});

test('E12b: both pathways validate with their elements and analytics known; every layer passes', () => {
  for (const x of SETS) {
    const { pathway, elements, analytics } = load(x);
    const r = validateArtefact(pathway, { known: [...elements, ...analytics] });
    assert.deepEqual(r.diagnostics.filter((d) => d.severity === 'error'), [], x.name);
    for (const [layer, v] of Object.entries(r.layers)) assert.equal(v.outcome, 'passed', `${x.name} ${layer}`);
  }
});

test('E12b: every element an analytic reads is an element of the pathway, and the paired analytic is not listed', () => {
  for (const x of SETS) {
    const { pathway, analytics } = load(x);
    const have = new Set(pathway.elements.map((e) => e.id));
    for (const a of analytics) for (const i of a.inputs) assert.ok(have.has(i.element), `${x.name} ${a.manifest.id} ${i.element}`);
    assert.ok(!pathway.analytics.some((e) => e.ref.id.startsWith('dm-ckd.')), x.name);
  }
});

test('E12b: static compatibility is compatible for the pathway and all three packages, data not assessed', () => {
  for (const x of SETS) {
    const { pathway, elements, analytics } = load(x);
    const r = resolveStaticCompat({ pathway, held: [...elements, ...analytics, pathway], runtime: RUNTIME });
    assert.equal(r.packages.length, 3, x.name);
    for (const e of [r.pathway, ...r.packages]) {
      assert.equal(e.outcome, 'compatible', x.name);
      assert.equal(e.checks[3].state, 'not-assessed');
    }
  }
});

test('E12b: an analytic that is not held makes the pathway compatible with limitations, not a failure', () => {
  for (const x of SETS) {
    const { pathway, elements, analytics } = load(x);
    const r = resolveStaticCompat({ pathway, held: [...elements, ...analytics.slice(0, 2), pathway], runtime: RUNTIME });
    assert.equal(r.pathway.outcome, 'compatible-with-limitations', x.name);
    assert.equal(r.packages[2].outcome, 'incompatible', x.name);
  }
});

test('E12b: each file equals its script output; nothing else changed; versions stay 0.1.0', () => {
  for (const x of SETS) {
    const { pathway } = load(x);
    assert.equal(read(`${x.name}.pathway.json`), text(x.s.build()), x.name);
    assert.equal(pathway.manifest.version, '0.1.0');
    assert.equal(pathway.entryForm.sections.length, 4);
    for (const k of ['rules', 'nodes', 'transitions', 'timing']) assert.ok(!(k in pathway), `${x.name} ${k}`);
  }
});

test('E12c1: dm-ckd lists the five analytics of its sources, all optional (the paired one is E12c2)', () => {
  const d = JSON.parse(read('dm-ckd.pathway.json'));
  assert.equal(d.analytics.length, 5);
  assert.ok(d.analytics.every((a) => a.requirement === 'optional'));
  assert.ok(!d.analytics.some((a) => a.ref.id === 'dm-ckd.paired-renal-glycaemic-documentation'));
});

test('E12b: no number in the lists, no markup or link in any text', () => {
  for (const x of SETS) {
    const { pathway } = load(x);
    walk(pathway.analytics, (v) => assert.notEqual(typeof v, 'number'));
    walk(pathway, (v) => { if (typeof v === 'string') assert.doesNotMatch(v, /[<>]|https?:/); });
  }
});
