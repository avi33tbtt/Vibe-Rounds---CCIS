import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { validateArtefact } from '../ccis-validator.js';

// Prototype. Synthetic data only. Not for clinical use. Row 5.2e2a (A-019): manifest.replacedBy.
const dir = new URL('../ccis/examples/snake/', import.meta.url);
const known = readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')));
const base = () => JSON.parse(JSON.stringify(known.find((d) => d.manifest?.type === 'pathway')));
const make = (status, rb) => { const d = base(); d.manifest.status = status; if (rb !== undefined) d.manifest.replacedBy = rb; return d; };
const diags = (d) => validateArtefact(d, { known }).diagnostics;
const has = (d, id) => diags(d).some((x) => x.ruleId === id);
const noRb = (d) => diags(d).filter((x) => /replacedBy/.test(x.path ?? x.pointer ?? '') || x.ruleId === 'CCIS-V8-008');
const NEW = { id: 'snake.newer', version: '2.0.0', note: 'Use the newer version.' };

test('deprecated with a valid pointer: no pointer diagnostic', () => assert.deepEqual(noRb(make('deprecated', NEW)), []));
test('withdrawn with a pointer: ok', () => assert.deepEqual(noRb(make('withdrawn', NEW)), []));
test('draft with a pointer: V8-008', () => assert.ok(has(make('draft', NEW), 'CCIS-V8-008')));
test('self pointer: V8-008', () => { const d = base(); d.manifest.status = 'deprecated'; d.manifest.replacedBy = { id: d.manifest.id, version: d.manifest.version }; assert.ok(has(d, 'CCIS-V8-008')); });
test('same id, new version: ok', () => { const d = base(); d.manifest.status = 'deprecated'; d.manifest.replacedBy = { id: d.manifest.id, version: '9.9.9' }; assert.deepEqual(noRb(d), []); });
test('no pointer: unchanged', () => assert.equal(has(make('deprecated'), 'CCIS-V8-008'), false));
test('bad id or version shape: refused by the schema', () => {
  assert.ok(diags(make('deprecated', { id: 'Bad Id', version: '2.0.0' })).some((x) => x.severity === 'error'));
  assert.ok(diags(make('deprecated', { id: 'snake.newer', version: '2' })).some((x) => x.severity === 'error'));
});
test('note over 200 characters: refused', () => assert.ok(diags(make('deprecated', { ...NEW, note: 'x'.repeat(201) })).some((x) => x.severity === 'error')));
