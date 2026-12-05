// Row U3.5a: the status badge. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STATUSES } from '../ccis-status-words.js';
import { statusBadge, badgeForState, BADGE_IDS } from '../ccis-status-badge.js';

test('1 every one of the seven statuses has an icon, a word and a class', () => {
  assert.equal(STATUSES.length, 7);
  for (const s of STATUSES) {
    const b = statusBadge(s.id);
    assert.equal(b.id, s.id);
    assert.equal(b.word, s.label);
    assert.equal(b.meaning, s.meaning);
    assert.ok(b.icon.length >= 1 && b.cls.startsWith('badge'), s.id);
  }
});

test('2 icons are all different, and the badge list equals the status list', () => {
  const icons = STATUSES.map((s) => statusBadge(s.id).icon);
  assert.equal(new Set(icons).size, icons.length);
  assert.deepEqual([...BADGE_IDS].sort(), STATUSES.map((s) => s.id).sort());
});

test('3 a run-record state maps to the same badge as its status', () => {
  for (const s of STATUSES.filter((x) => x.state !== null)) assert.deepEqual(badgeForState(s.state), statusBadge(s.id));
  assert.equal(badgeForState('parameter-not-enabled').word, 'Setting off');
});

test('4 unknown and hostile input gives Unreadable and is never echoed', () => {
  for (const x of ['<img onerror=x>', '__proto__', '', null, undefined, 7, {}, 'constructor']) {
    for (const b of [statusBadge(x), badgeForState(x)]) {
      assert.equal(b.id, 'unreadable');
      assert.equal(b.word, 'Unreadable');
      assert.doesNotMatch(JSON.stringify(b), /img|proto|constructor/);
    }
  }
});

test('5 the badge is frozen and the class names are plain words only', () => {
  const b = statusBadge('conflict');
  assert.ok(Object.isFrozen(b));
  for (const id of BADGE_IDS) assert.match(statusBadge(id).cls, /^[a-z-]+( [a-z-]+)?$/);
});
