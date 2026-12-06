// Row 5.5b: 30 synthetic subjects, hand-asserted expected results and the counts-only manifest. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { evaluateCohort, cohortManifest } from '../ccis-cohort.js';

const load = (f) => JSON.parse(readFileSync(new URL(`../ccis/fixtures/cohort/${f}`, import.meta.url), 'utf8'));
const { subjects } = load('subjects.json');
const { definition } = load('definition.json');
const expected = load('expected.json');
const run = (s = subjects) => evaluateCohort({ definition, subjects: s });
const manifestOf = (s) => cohortManifest(definition, run(s));

test('5.5b: all 30 results equal the hand-asserted expected file', () => {
  const r = run();
  assert.equal(r.ok, true);
  assert.equal(r.results.length, 30);
  assert.deepEqual(r.results, expected.results);
});

test('5.5b: the manifest equals the expected manifest and the counts sum to 30', () => {
  const m = manifestOf().manifest;
  assert.deepEqual(m, expected.manifest);
  assert.equal(m.counts.eligible + m.counts.notEligible + m.counts.indeterminate, m.counts.total);
  assert.deepEqual([m.counts.eligible, m.counts.notEligible, m.counts.indeterminate, m.counts.total], [10, 8, 12, 30]);
});

test('5.5b: a subject is not-eligible only when some criterion is a known false', () => {
  for (const x of run().results) assert.equal(x.state === 'not-eligible', x.reasons.some((k) => k.state === 'false'), x.subject);
});

test('5.5b: the 12 hard cases with no known false are all indeterminate, never not-eligible', () => {
  const hard = run().results.filter((x) => !x.reasons.some((k) => k.state === 'false') && x.reasons.some((k) => k.state === 'indeterminate'));
  assert.equal(hard.length, 12);
  assert.ok(hard.every((x) => x.state === 'indeterminate'));
});

test('5.5b: a subject with only entered-in-error records is indeterminate with no refs', () => {
  const s = subjects.find((x) => x.context.observations.length === 3 && x.context.observations.every((o) => o.status === 'entered-in-error'));
  assert.ok(s);
  const r = run([s]).results[0];
  assert.deepEqual([r.state, r.reasons.flatMap((k) => k.refs)], ['indeterminate', []]);
});

test('5.5b: the manifest holds no subject key and no record id', () => {
  const text = JSON.stringify(manifestOf());
  assert.ok(!/S-0\d\d/.test(text));
  assert.ok(!/-r\d/.test(text));
});

test('5.5b: identical runs and a shuffled subject order give the same manifest bytes', () => {
  const a = JSON.stringify(manifestOf());
  assert.equal(a, JSON.stringify(manifestOf()));
  assert.equal(a, JSON.stringify(manifestOf([...subjects].reverse())));
  assert.deepEqual(run([...subjects].reverse()).results, expected.results);
});

test('5.5b: every fixture file carries the synthetic label; a bad definition gives no manifest', () => {
  for (const f of ['subjects.json', 'definition.json', 'expected.json']) {
    const j = load(f);
    assert.deepEqual([j.synthetic, j.label], [true, 'Synthetic data only. Not for clinical use.']);
  }
  assert.deepEqual(cohortManifest(null, run()), { ok: false, code: 'CO-001' });
});
