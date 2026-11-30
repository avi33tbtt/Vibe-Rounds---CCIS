// Row 5.1b1a: a linear conversion is amount * factor + offset (A-016). Synthetic data only. Not for clinical use.
// Units `u` and `v` and the numbers are test inputs with exact binary results (v = 2u + 10), not clinical values.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prepareAnalytic } from '../ccis-exec.js';
import { runAnalytic } from '../ccis-bind.js';
import { canonicalize, checksumOf } from '../ccis-compile.js';

const T = '2026-03-02T12:00:00Z';
const RT = { limits: { maxSteps: 1000, maxDepth: 24, maxOutputBytes: 65536 } };
const C = (extra = {}) => ({ id: 'u-to-v', version: '0.1.0', from: 'u', to: 'v', kind: 'linear', factor: 2, offset: 10, ...extra });
const P = { id: 'lim', label: 'Limit', kind: 'quantity', units: ['v', 'u'], allowedRange: { min: 0, max: 20 }, enabledByDefault: false, suppliedBy: 'Local clinician (role, not yet named)' };
const REF = (id) => ({ ref: 'parameter', id });
// reading minus the limit converted into v
const mk = (conv = C(), expr = { op: 'sub', args: [{ ref: 'input', id: 't' }, { op: 'convert', args: [REF('lim'), { ref: 'conversion', id: 'u-to-v' }] }] }, inUnit = 'v') => ({
  manifest: { id: 'x.o', name: 'o', publisher: { name: 'Synthetic' }, standard: { version: '0.2.0' }, status: 'draft', type: 'analytics-package', version: '0.1.0' },
  inputs: [{ key: 't', element: 'x.el', field: 'temp', type: 'quantity', units: [inUnit], onMissing: 'needs-data' }],
  parameters: [P], conversions: [conv], operatorSet: { name: 'ccis-core-ops', version: '0.2.0' },
  computation: [{ output: 'd', expr }],
  outputs: [{ id: 'd', kind: 'value', valueType: 'quantity', unit: 'v', states: ['needs-data', 'parameter-not-enabled'], carries: ['warnings', 'limitations', 'missingDataNotes'] }],
  executionProfile: { maxDepth: 24, maxOutputBytes: 65536, maxSteps: 1000 },
  limitations: { statement: 'Synthetic test.', items: [] },
});
const prep = (a) => prepareAnalytic({ analytic: a, checksum: checksumOf(canonicalize(a).text), runtime: RT });
const ctx = (value, unit = 'v') => ({ contextForm: 'ccis-context/1', observations: [{ id: 'o1', concept: { id: 'x.el.temp' }, status: 'final', kind: 'quantity', value, unit }] });
const go = (a, supplied, c = ctx(40)) => { const p = prep(a); assert.equal(p.ok, true, JSON.stringify(p)); return runAnalytic({ prepared: p.prepared, context: c, supplied, evaluationTime: T }); };
const lim = (amount, unit = 'u') => ({ lim: { value: { amount, unit } } });
const shown = (r) => [r.ok, r.ok ? [r.results[0].value.amount, r.results[0].value.unit] : r.refusal.id];

test('binder: a supplied value in u is converted with the offset before the range check (5 u is 20 v, inside 0 to 20; 5.5 u is 21 v, refused)', () => {
  assert.deepEqual(shown(go(mk(), lim(5))), [true, [20, 'v']]);
  assert.deepEqual(shown(go(mk(), lim(5.5))), [false, 'B-008']);
});

test('binder: with no offset it is factor only, as before (5 u is 10 v; 10.5 u is 21 v, refused)', () => {
  const plain = C(); delete plain.offset;
  assert.deepEqual(shown(go(mk(plain), lim(5))), [true, [30, 'v']]);
  assert.deepEqual(shown(go(mk(plain), lim(10.5))), [false, 'B-008']);
});

test('executor: convert gives amount * factor + offset in the target unit (3 u is 16 v, so 40 minus 16 is 24 v)', () => {
  assert.deepEqual(shown(go(mk(), lim(3))), [true, [24, 'v']]);
});

test('executor: a value already in the target unit is returned unchanged (7 v: 40 minus 7 is 33 v)', () => {
  assert.deepEqual(shown(go(mk(), lim(7, 'v'))), [true, [33, 'v']]);
});

test('a negative offset works (factor 2, offset -10: 5 u is 0 v, accepted; 4.9 u is -0.2 v, refused)', () => {
  const neg = C({ offset: -10 });
  assert.deepEqual(shown(go(mk(neg), lim(5))), [true, [40, 'v']]);
  assert.deepEqual(shown(go(mk(neg), lim(4.9))), [false, 'B-008']);
});

test('an offset that is not a number (a string, null, true, an object) is refused X-015 before any run', () => {
  for (const bad of ['10', null, true, {}]) { // JSON cannot carry Infinity or NaN, and they have no canonical form
    const p = prep(mk(C({ offset: bad })));
    assert.equal(p.ok, false, String(bad));
    assert.ok(JSON.stringify(p).includes('X-015'), String(bad));
  }
});

test('an overflow in the executor is refused, never a number (a reading of 1e308 u with factor 2)', () => {
  const a = mk(C({ offset: 0 }), { op: 'convert', args: [{ ref: 'input', id: 't' }, { ref: 'conversion', id: 'u-to-v' }] }, 'u');
  const r = go(a, {}, ctx(1e308, 'u'));
  assert.equal(r.ok, false);
  assert.equal(r.refusal.id, 'B-009');
  assert.ok(JSON.stringify(r.refusal).includes('X-013'), JSON.stringify(r.refusal));
});

test('changing only the offset changes the checksum; two runs are byte-identical', () => {
  assert.notEqual(checksumOf(canonicalize(mk()).text), checksumOf(canonicalize(mk(C({ offset: 11 }))).text));
  assert.equal(JSON.stringify(go(mk(), lim(3))), JSON.stringify(go(mk(), lim(3))));
});
