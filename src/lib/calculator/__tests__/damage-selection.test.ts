import { test } from 'node:test';
import assert from 'node:assert/strict';
import characters from '../../../data/characters.json' with { type: 'json' };
import discs from '../../../data/discs.json' with { type: 'json' };
import { createEmptyAdvancedBuild, compressAdvancedBuild } from '../../utils.ts';
import { decompressAdvancedBuild } from '../../share-link.ts';
import { upsertSavedPreset, type SavedPresetRecord } from '../../saved-presets.ts';
import { resolveDamageSelection, damageSelectionHref } from '../damage-selection.ts';

function select(query: string, saved: SavedPresetRecord[] = []) {
  return resolveDamageSelection(new URLSearchParams(query), saved, characters, discs);
}

test('invalid or empty damage sources cannot claim a sync or reopen a stale team', () => {
  for (const query of ['b=', 'b=bad-code', 'preset=unknown', 'char=unknown', 'saved=missing', 'char=constructor', 'b=bad&char=103']) {
    const result = select(query);
    assert.ok(result.error, query);
    assert.equal(result.build, null);
    assert.equal(result.savedId, '');
    assert.equal(result.advancedHref, '/builder/advanced');
  }
  assert.equal(select('').error, undefined);
  assert.equal(select('b=' + compressAdvancedBuild(createEmptyAdvancedBuild())).build, null);
});

test('switching from shared A to saved B and clearing has a single consistent URL and build', () => {
  const a = createEmptyAdvancedBuild();
  a.slots.vanguard.characterId = 103;
  a.name = 'A';
  const query = new URLSearchParams({ b: compressAdvancedBuild(a), tracking: 'keep' });
  const first = select(query.toString());
  assert.equal(first.build?.name, 'A');
  assert.equal(first.savedId, '');
  assert.equal(new URL(first.advancedHref, 'https://example.org').searchParams.get('b'), query.get('b'));

  const b = createEmptyAdvancedBuild();
  b.slots.vanguard.characterId = 110;
  const saved = upsertSavedPreset([], {
    ...b, name: 'B', mode: 'advanced', combatRotation: {
      version: 1, slots: { vanguard: [{
        id: 'idle', name: 'Skill', source: 'skill', hits: 1, casts: 0,
        scalingStat: 'ATK', damageType: 'Skill', motionValuePct: 370,
      }] },
    },
  });
  assert.ok(saved);
  const { list, record } = saved;
  const next = new URL(damageSelectionHref(query, record.id), 'https://example.org');
  assert.equal(next.searchParams.has('b'), false);
  assert.equal(next.searchParams.get('tracking'), 'keep');
  const second = select(next.search, list);
  assert.equal(second.build?.name, 'B');
  assert.equal(second.build?.slots.vanguard.characterId, 110);
  assert.equal(second.build?.rotation?.slots.vanguard?.[0].casts, 0);
  assert.equal(second.savedId, record.id);
  assert.equal(second.advancedHref, '/builder/advanced?saved=' + encodeURIComponent(record.id));
  const cleared = new URL(damageSelectionHref(next.searchParams, ''), 'https://example.org');
  assert.equal(cleared.searchParams.has('saved'), false);
  assert.equal(select(cleared.search, list).build, null);
});

test('a starter character stays selected when the player follows Edit to Advanced', () => {
  const loaded = select('char=110');
  assert.equal(loaded.starterName, 'Firenze');
  const code = new URL(loaded.advancedHref, 'https://example.org').searchParams.get('b');
  assert.ok(code);
  const decoded = decompressAdvancedBuild(code, characters, discs);
  assert.equal(decoded?.slots.vanguard.characterId, 110);
  assert.equal(decoded?.slots.support.characterId, null);
});
