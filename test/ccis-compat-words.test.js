// Row U1.5a: compatibility in plain words. Prototype. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { importEnvelope } from '../ccis-import.js';
import { CHECK_NAMES } from '../ccis-compat.js';
import { heldFromMarket } from '../ccis-app-import-report.js';
import { compatibilityFor } from '../ccis-app-catalogue.js';
import { mountCatalogueView } from '../ccis-app-catalogue-view.js';
import { GUIDANCE } from '../ccis-app-guidance.js';
import { compatSentences, safeName, CHECK_PHRASES, STATUS_WORDS, MAX_NAME, MAX_SENTENCES, WORDS_STATUS } from '../ccis-compat-words.js';
import { HOSTILE, inert } from './hostile-kit.js';

const load = (dir) => {
  const index = JSON.parse(readFileSync(`${dir}/index.json`, 'utf8'));
  return { index, files: Object.fromEntries(index.entries.map((e) => [e.path, readFileSync(`${dir}/${e.path}`, 'utf8')])) };
};
const market = load('market');
const KEY = 'snake.documentation-path@0.1.0';
const context = importEnvelope(JSON.parse(readFileSync('ccis/fixtures/snake/boundary/boundary-01-edge-inside.envelope.json', 'utf8')), { held: heldFromMarket(market) }).context;
const deepFreeze = (o) => { if (o && typeof o === 'object') { Object.values(o).forEach(deepFreeze); Object.freeze(o); } return o; };
const pkg = (over = {}) => ({ ref: { type: 'analytics-package', id: 'ckd.kidney-function', version: '0.1.0' }, outcome: 'needs-data', checks: [], missingData: [], ...over });
const miss = (key, onMissing = 'needs-data', observed = []) => ({ key, concept: `el.${key}`, onMissing, observed });

test('the plan example: no recorded creatinine says Needs data in plain words', () => {
  const r = { pathway: pkg({ ref: { type: 'pathway', id: 'p', version: '1.0.0' }, outcome: 'compatible' }), packages: [pkg({ missingData: [miss('creat')] })] };
  const s = compatSentences(r, { conceptLabel: (c, k) => (k === 'creat' ? 'creatinine' : k) });
  assert.deepEqual(s.map((x) => x.text), ['This case has no recorded creatinine, so results from "ckd.kidney-function" will say "Needs data".']);
  assert.equal(s[0].kind, 'data');
});

test('missing is not absent: an entry recorded as absent, unknown or not collected is said as that', () => {
  const r = { packages: [pkg({ missingData: [miss('a', 'needs-data', ['absent']), miss('b', 'needs-data', ['unknown']), miss('c', 'needs-data', ['not-collected'])] })] };
  const t = compatSentences(r).map((x) => x.text).join(' ');
  assert.match(t, /has a recorded as absent only/);
  assert.match(t, /b recorded as unknown only/);
  assert.match(t, /c recorded as not collected only/);
  assert.doesNotMatch(t, /normal|negative|healthy/i);
});

test('inputs with a declared fallback result say that result, not Needs data', () => {
  const t = compatSentences({ packages: [pkg({ outcome: 'compatible-with-limitations', missingData: [miss('hr', 'indeterminate')] })] })[0].text;
  assert.equal(t, 'This case has no usable hr, so results from "ckd.kidney-function" will show "indeterminate" for it.');
});

test('many gaps give one line, with the names cut to six and a count', () => {
  const ten = Array.from({ length: 10 }, (_, i) => miss(`k${i}`));
  const s = compatSentences({ packages: [pkg({ missingData: ten })] });
  assert.equal(s.length, 1);
  assert.match(s[0].text, /no recorded k0, k1, k2, k3, k4, k5 and 4 more,/);
});

test('settings that are off: one sentence, with the guidance status word', () => {
  const f = (id) => ({ reason: 'CMP-4-04', state: 'limited', detail: `The parameter "${id}" is not enabled.`, needs: 'n' });
  const s = compatSentences({ packages: [pkg({ outcome: 'compatible-with-limitations', checks: [{ name: 'data-readiness', state: 'limited', findings: [f('x1'), f('x2')] }] })] });
  assert.equal(s.length, 1);
  assert.equal(s[0].kind, 'setting');
  assert.match(s[0].text, /^Local settings \(x1 and x2\) are switched off, so results from "ckd.kidney-function" that need them will say "Setting off"\.$/);
});

test('a failed check says what stopped it, one fixed phrase per check, and never "Compatible"', () => {
  for (const name of CHECK_NAMES) {
    const e = pkg({ outcome: name === 'assurance' ? 'not-eligible' : 'incompatible', checks: [{ name, state: 'not-met', findings: [] }] });
    const [s] = compatSentences({ packages: [e] });
    assert.equal(s.kind, 'blocked');
    assert.ok(s.text.includes(CHECK_PHRASES[name]), name);
  }
  assert.deepEqual(Object.keys(CHECK_PHRASES).sort(), [...CHECK_NAMES].sort());
  const unknown = compatSentences({ packages: [pkg({ outcome: 'incompatible', checks: [] })] });
  assert.match(unknown[0].text, /does not recognise the reason/);
});

test('everything compatible says one fixed sentence; nothing to read says nothing', () => {
  assert.deepEqual(compatSentences({ pathway: pkg({ outcome: 'compatible' }), packages: [pkg({ outcome: 'compatible' })] }).map((x) => x.text), ['Nothing is missing for this case.']);
  assert.deepEqual(compatSentences(null), []);
  assert.deepEqual(compatSentences({}), []);
  assert.deepEqual(compatSentences({ packages: 'x' }), []);
});

test('the status words are the ones the guidance block uses, both read from the shared file (U1.6)', () => {
  const items = GUIDANCE.sections.find((x) => x.id === 'statuses').items;
  assert.ok(items.some((i) => i.startsWith(`${STATUS_WORDS.needsData}:`)));
  assert.ok(items.some((i) => i.startsWith(`${STATUS_WORDS.settingOff}:`)));
});

test('wording stays marked as a draft until a clinician reviews it', () => {
  assert.deepEqual({ ...WORDS_STATUS }, { status: 'draft-unreviewed', reviewer: null });
});

test('real market: no case loaded and a loaded case, same function, deterministic, input not changed', () => {
  const none = compatibilityFor({ market, pathwayKey: KEY, context: null }).result;
  deepFreeze(none);
  const a = compatSentences(none);
  assert.deepEqual(a, compatSentences(none));
  assert.ok(a.length > 0 && a.length <= MAX_SENTENCES + 1);
  assert.ok(a.some((x) => x.text.startsWith('No case has been loaded')));
  const withCase = compatibilityFor({ market, pathwayKey: KEY, context }).result;
  const b = compatSentences(withCase);
  assert.ok(!b.some((x) => x.text.startsWith('No case has been loaded')));
  assert.deepEqual(b.map((x) => x.id), b.map((_, i) => `s${i + 1}`));
});

test('no sentence carries a patient value, date or code from the case', () => {
  const withCase = compatibilityFor({ market, pathwayKey: KEY, context }).result;
  const values = context.observations.flatMap((o) => [o.value, o.valueText, o.effectiveTime, o.recordedAt].filter((v) => typeof v === 'string' && v.length > 5));
  const t = compatSentences(withCase).map((x) => x.text).join('\n');
  for (const v of values) assert.ok(!t.includes(v), v);
});

test('hostile ids, keys, states and parameter names stay short, one line and inert on the page', () => {
  for (const h of HOSTILE) {
    const e = pkg({
      ref: { type: 'analytics-package', id: h, version: '1.0.0' },
      checks: [{ name: 'data-readiness', state: 'limited', findings: [{ reason: 'CMP-4-04', state: 'limited', detail: `The parameter "${h}" is not enabled.`, needs: 'n' }] }],
      missingData: [miss(h, 'needs-data', [h]), miss(h, h, [])],
    });
    const result = { pathway: pkg({ ref: { type: 'pathway', id: h, version: '1' }, outcome: 'compatible' }), packages: [e] };
    const s = compatSentences(result, { conceptLabel: () => h });
    assert.ok(s.length > 0);
    for (const x of s) {
      assert.ok(!/[\u0000-\u001f]/.test(x.text));
      assert.ok(x.text.length < 12 * MAX_NAME, `${x.text.length}`);
    }
    const w = new JSDOM('<div id="r"></div>').window;
    const api = mountCatalogueView({ document: w.document, root: w.document.getElementById('r'), onState: () => {} });
    api.showResult(result);
    inert(w.document.getElementById('r'), 'catalogue plain words');
  }
  assert.equal(safeName('a\u0000b\nc'), 'a b c');
  assert.equal(safeName('x'.repeat(500)).length, MAX_NAME + 3);
  assert.equal(safeName(42), 'an unnamed item');
});

test('the catalogue view shows the sentences under "In plain words"', () => {
  const w = new JSDOM('<div id="r"></div>').window;
  const api = mountCatalogueView({ document: w.document, root: w.document.getElementById('r'), onState: () => {} });
  api.showResult(compatibilityFor({ market, pathwayKey: KEY, context: null }).result);
  const t = w.document.getElementById('r').textContent;
  assert.match(t, /In plain words/);
  assert.match(t, /No case has been loaded, so results from "snake\.bite-to-antivenom-interval" will say "Needs data"\./);
});

test('the module is pure: the only import is the shared status words; no clock, storage or network', () => {
  const src = readFileSync('ccis-compat-words.js', 'utf8');
  assert.deepEqual([...src.matchAll(/^import .* from '(.*)';$/gm)].map((m) => m[1]), ['./ccis-status-words.js']);
  assert.doesNotMatch(src, /Date\.now|new Date|Math\.random|fetch\(|localStorage|sessionStorage|document\.|process\./);
});
