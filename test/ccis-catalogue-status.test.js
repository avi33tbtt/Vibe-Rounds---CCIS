import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { statusRecord, STATUS_LABELS } from '../ccis-catalogue-status.js';

// Prototype. Synthetic data only. Not for clinical use. Row 5.2e1.
const REC = (version) => ({ version, population: 'adults', setting: 'clinic', intendedUse: 'documentation' });
const file = (validation) => JSON.stringify({ manifest: validation === undefined ? {} : { validation } });
const mk = () => ({
  index: { entries: [] },
  files: {
    'draft.json': file(), 'ok.json': file(REC('1.0.0')), 'other.json': file(REC('0.9.0')), 'none.json': file(),
    'cond.json': file(REC('1.0.0')), 'bad.json': '{not json', 'part.json': file({ version: '1.0.0', population: 'adults' }),
  },
});
const ent = (path, status, version = '1.0.0') => ({ id: path.replace('.json', ''), version, status, path });
const run = (path, status, version) => statusRecord({ market: mk(), entry: ent(path, status, version) });

test('1: draft without a record: label, nothing credited, no record', () => {
  const r = run('draft.json', 'draft');
  assert.deepEqual(r, { ok: true, status: 'draft', label: 'Draft', credited: null, record: null, reason: null });
});

test('2: validated with a matching record is credited and the record is exact', () => {
  const r = run('ok.json', 'validated');
  assert.equal(r.credited, true);
  assert.equal(r.label, 'Validated');
  assert.deepEqual(r.record, REC('1.0.0'));
  assert.equal(r.reason, null);
});

test('3: a record for another version is not credited and the reason names both versions', () => {
  const r = run('other.json', 'validated');
  assert.equal(r.credited, false);
  assert.match(r.reason, /0\.9\.0/);
  assert.match(r.reason, /1\.0\.0/);
  assert.deepEqual(r.record, REC('0.9.0'));
});

test('4: validated with no record, or an incomplete one, is not credited', () => {
  const a = run('none.json', 'validated');
  assert.equal(a.credited, false);
  assert.equal(a.record, null);
  const b = run('part.json', 'validated');
  assert.equal(b.credited, false);
  assert.equal(b.record, null);
  assert.match(b.reason, /setting, intendedUse/);
});

test('5: conditionally validated follows the same rule', () => {
  assert.equal(run('cond.json', 'conditionally-validated').credited, true);
  assert.equal(run('cond.json', 'conditionally-validated', '2.0.0').credited, false);
});

test('6: an unknown status has no label and is not guessed', () => {
  const r = run('ok.json', 'approved');
  assert.equal(r.label, null);
  assert.equal(r.credited, null);
  assert.match(r.reason, /not one this catalogue knows/);
  assert.equal(run('ok.json', 'toString').label, null);
});

test('7: unreadable JSON on a validated entry is not credited and does not throw', () => {
  const r = run('bad.json', 'validated');
  assert.equal(r.credited, false);
  assert.equal(r.record, null);
  assert.match(r.reason, /could not be read/);
});

test('8: refusals, the nine statuses match the schema, identical runs, input unchanged', () => {
  assert.equal(statusRecord({ market: { index: {} }, entry: ent('a.json', 'draft') }).code, 'CAT-S-001');
  assert.equal(statusRecord({ market: mk(), entry: { id: 'a', version: '1.0.0', path: 'a.json' } }).code, 'CAT-S-002');
  assert.equal(statusRecord().code, 'CAT-S-001');
  const schema = JSON.parse(readFileSync(new URL('../ccis/schemas/manifest.schema.json', import.meta.url), 'utf8'));
  assert.deepEqual(Object.keys(STATUS_LABELS), schema.properties.status.enum);
  const m = mk();
  const before = JSON.stringify(m);
  const a = JSON.stringify(statusRecord({ market: m, entry: ent('ok.json', 'validated') }));
  assert.equal(a, JSON.stringify(statusRecord({ market: m, entry: ent('ok.json', 'validated') })));
  assert.equal(JSON.stringify(m), before);
});
