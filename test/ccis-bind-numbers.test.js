// Row E5a: the binder reads one present integer or quantity record. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prepareAnalytic } from '../ccis-exec.js';
import { runAnalytic } from '../ccis-bind.js';
import { canonicalize, checksumOf } from '../ccis-compile.js';

const T = '2026-03-02T12:00:00Z';
const mk = (inputType, units) => ({
  manifest: { id: 'x.nums', name: 'n', publisher: { name: 'Synthetic' }, standard: { version: '0.2.0' }, status: 'draft', type: 'analytics-package', version: '0.1.0' },
  inputs: [{ key: 'v', element: 'x.el', field: 'val', type: inputType, ...(units ? { units } : {}), onMissing: 'indeterminate' }],
  parameters: [], operatorSet: { name: 'ccis-core-ops', version: '0.2.0' },
  computation: [{ output: 'n', expr: { op: 'count', args: [{ op: 'is-present', args: [{ ref: 'input', id: 'v' }] }] } }],
  outputs: [{ id: 'n', kind: 'value', valueType: 'integer', unit: '1', states: ['indeterminate'], carries: ['warnings', 'limitations', 'missingDataNotes'] }],
  executionProfile: { maxDepth: 24, maxOutputBytes: 65536, maxSteps: 1000 },
  limitations: { statement: 'Synthetic test.', items: [] },
});
const prep = (a) => { const r = prepareAnalytic({ analytic: a, checksum: checksumOf(canonicalize(a).text), runtime: { limits: { maxSteps: 1000, maxDepth: 24, maxOutputBytes: 65536 } } }); assert.equal(r.ok, true, JSON.stringify(r)); return r.prepared; };
const ctx = (o) => ({ contextForm: 'ccis-context/1', observations: [{ id: 'o1', concept: { id: 'x.el.val' }, status: 'final', ...o }] });
const bind = (a, o) => runAnalytic({ prepared: prep(a), context: ctx(o), supplied: {}, evaluationTime: T });
const refusal = (r) => [r.ok, r.refusal?.id];

test('E5a: an integer record with a declared unit binds and is present', () => {
  const r = bind(mk('integer', ['/min']), { kind: 'integer', value: 70, unit: '/min' });
  assert.deepEqual([r.ok, r.results[0].value.amount], [true, 1]);
});

test('E5a: a quantity record with a declared unit binds', () => {
  const r = bind(mk('quantity', ['Cel']), { kind: 'quantity', value: 36.5, unit: 'Cel' });
  assert.deepEqual([r.ok, r.results[0].value.amount], [true, 1]);
});

test('E5a: an undeclared unit is refused B-004, with no conversion', () => {
  assert.deepEqual(refusal(bind(mk('quantity', ['Cel']), { kind: 'quantity', value: 98, unit: '[degF]' })), [false, 'B-004']);
});

test('E5a: a non-integer value for an integer input is refused B-004', () => {
  assert.deepEqual(refusal(bind(mk('integer', ['/min']), { kind: 'integer', value: 70.5, unit: '/min' })), [false, 'B-004']);
});

test('E5a: a record of the wrong kind is refused B-004', () => {
  assert.deepEqual(refusal(bind(mk('quantity', ['Cel']), { kind: 'string', value: 'warm', unit: 'Cel' })), [false, 'B-004']);
});

test('E5a: an integer without a unit uses the one declared unit', () => {
  const r = bind(mk('integer', ['1']), { kind: 'integer', value: 3 });
  assert.deepEqual([r.ok, r.results[0].value.amount], [true, 1]);
});

test('E5a: an integer without a unit and two declared units is refused B-004, a quantity without a unit too', () => {
  assert.deepEqual(refusal(bind(mk('integer', ['/min', '1']), { kind: 'integer', value: 3 })), [false, 'B-004']);
  assert.deepEqual(refusal(bind(mk('quantity', ['Cel']), { kind: 'quantity', value: 36 })), [false, 'B-004']);
});

test('E5a: boolean and date inputs are still refused B-005 (string is read from row 4.5g.0b)', () => {
  for (const t of ['boolean', 'date']) assert.deepEqual(refusal(bind(mk(t, undefined), { kind: t, value: 'x' })), [false, 'B-005'], t);
});
