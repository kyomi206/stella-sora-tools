import { test } from 'node:test';
import assert from 'node:assert/strict';
import { packAdvancedPresetCode } from '../preset-code.ts';
import { getLatestDraftMode } from '../resume-squad.ts';
import { createEmptyDiscsAndNotes } from '../saved-presets.ts';

const emptySlots = {
  vanguard: { characterId: null, potentials: [] },
  versatile: { characterId: null, potentials: [] },
  support: { characterId: null, potentials: [] },
};
const settings = createEmptyDiscsAndNotes();
const squadCode = packAdvancedPresetCode({
  ...settings,
  slots: { ...emptySlots, vanguard: { characterId: 121, potentials: [] } },
});
const notesCode = packAdvancedPresetCode({
  ...settings,
  slots: emptySlots,
  targetNotes: { 'Melody of Pummel': 10 },
});
const zeroNotesCode = packAdvancedPresetCode({
  ...settings,
  slots: emptySlots,
  targetNotes: { 'Melody of Pummel': 0 },
});
assert.ok(squadCode);
assert.ok(notesCode);
assert.ok(zeroNotesCode);
const entry = (updatedAt: unknown, advCode: unknown = squadCode) => ({ updatedAt, advCode });
const select = (map: unknown) => getLatestDraftMode(JSON.stringify(map));

test('picks the most recently edited meaningful Basic or Advanced draft', () => {
  assert.equal(select({ basic: entry(2000), advanced: entry(1000, notesCode) }), 'basic');
  assert.equal(select({ basic: entry(1000), advanced: entry(2000, notesCode) }), 'advanced');
});

test('breaks identical timestamps in favor of Basic', () => {
  assert.equal(select({ basic: entry(2000), advanced: entry(2000, notesCode) }), 'basic');
});

test('ignores newer drafts the Builder cannot decode or would reopen empty', () => {
  assert.equal(select({ basic: entry(1000), advanced: entry(2000, 'SST1bad') }), 'basic');
  assert.equal(select({ basic: entry(2000, notesCode), advanced: entry(1000, notesCode) }), 'advanced');
  assert.equal(select({ basic: entry(1000), advanced: entry(2000, zeroNotesCode) }), 'basic');
});

test('ignores unrecognized modes and invalid draft timestamps', () => {
  for (const invalid of [undefined, null, -1, 0, 1.5, '2000', Number.MAX_SAFE_INTEGER + 1]) {
    assert.equal(select({ basic: entry(1000), advanced: entry(invalid, notesCode) }), 'basic');
  }
  assert.equal(select({ other: entry(1000) }), null);
});

test('offers to start when the map is missing, invalid, or empty', () => {
  for (const invalid of [null, '', '{', 'true', '[]', '{}', '{"basic":null}']) {
    assert.equal(getLatestDraftMode(invalid), null);
  }
});
