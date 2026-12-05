// Row U3.5b: the four steps show only their own sections (jsdom). Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { STEP_SECTIONS, ALL_SECTION_IDS, stepOfSection, nextStepId } from '../ccis-step-sections.js';
import { mountShell, CCIS_SHELL } from '../ccis-app-shell.js';

const tpl = readFileSync(new URL('../ccis-app.template.html', import.meta.url), 'utf8');
const sectionIds = [...tpl.matchAll(/<section id="([a-z]+)"/g)].map((m) => m[1]);
const page = () => {
  const dom = new JSDOM('<!doctype html><header><div id="shell-steps"></div><div id="shell-help"></div></header><main>' + sectionIds.map((i) => `<section id="${i}"></section>`).join('') + '</main>', { url: 'http://x.test/' });
  const d = dom.window.document;
  mountShell({ document: d, stepsRoot: d.getElementById('shell-steps'), helpRoot: d.getElementById('shell-help') });
  return { dom, d };
};
const shown = (d) => sectionIds.filter((i) => !d.getElementById(i).hidden);

test('1 every section of the page is in exactly one step, and each group holds its step id', () => {
  assert.deepEqual([...ALL_SECTION_IDS].sort(), [...sectionIds].sort());
  assert.equal(new Set(ALL_SECTION_IDS).size, ALL_SECTION_IDS.length);
  assert.deepEqual(Object.keys(STEP_SECTIONS), CCIS_SHELL.steps.map((s) => s.id));
  for (const [step, ids] of Object.entries(STEP_SECTIONS)) assert.ok(ids.includes(step));
});

test('2 the first step shows its sections only; a click on a step switches them', () => {
  const { dom, d } = page();
  assert.deepEqual(shown(d), STEP_SECTIONS.market);
  [...d.querySelectorAll('#shell-steps a')].find((a) => a.getAttribute('href') === '#results').click();
  assert.deepEqual(shown(d), STEP_SECTIONS.results);
  assert.equal(d.querySelector('#shell-steps [aria-current="step"]').getAttribute('href'), '#results');
  assert.equal(dom.window.localStorage.length, 0);
});

test('3 the Next step link follows the order and is gone after the last step', () => {
  const { d } = page();
  const link = () => d.querySelector('.vr-next a');
  assert.equal(link().textContent, 'Next step: Check fit');
  link().click();
  assert.deepEqual(shown(d), STEP_SECTIONS.compat);
  d.querySelector('.vr-next a').click(); d.querySelector('.vr-next a').click();
  assert.deepEqual(shown(d), STEP_SECTIONS.results);
  assert.equal(link(), null);
});

test('4 a section id in the address picks its step; an unknown id changes nothing', () => {
  assert.equal(stepOfSection('clinician'), 'results');
  assert.equal(stepOfSection('<x>'), null);
  assert.equal(nextStepId(['a', 'b'], 'a'), 'b');
  assert.equal(nextStepId(['a', 'b'], 'zzz'), null);
  const { d } = page();
  [...d.querySelectorAll('#shell-steps a')][2].click();
  assert.deepEqual(shown(d), STEP_SECTIONS.run);
});

test('5 nothing is removed: every section still exists after switching', () => {
  const { d } = page();
  [...d.querySelectorAll('#shell-steps a')][3].click();
  assert.deepEqual(sectionIds.filter((i) => d.getElementById(i)), sectionIds);
});
