import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import LZString from 'lz-string';
import characters from '../../data/characters.json' with { type: 'json' };
import discs from '../../data/discs.json' with { type: 'json' };
import { compressAdvancedBuild, createEmptyAdvancedBuild } from '../utils.ts';
import { packAdvancedPresetCode } from '../preset-code.ts';
import { decompressBuild, decompressAdvancedBuild } from '../share-link.ts';
import * as saved from '../saved-presets.ts';
import { preserveDraftBeforeImport, resolveBuilderImport } from '../builder-import.ts';
import type { BuildRotation } from '../calculator/build-rotation.ts';

const rotation: BuildRotation = {
  version: 1,
  slots: { vanguard: [{
    id: 'skill', source: 'skill', name: 'Main', damageType: 'Skill',
    scalingStat: 'ATK', motionValuePct: 420, hits: 1, casts: 2,
  }] },
};
const original = createEmptyAdvancedBuild();
original.name = 'My draft';
original.slots.vanguard.characterId = 103;
original.rotation = rotation;

function storage() {
  const map = new Map<string, string>();
  const mockStorage = {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => { map.set(key, value); },
    removeItem: (key: string) => { map.delete(key); },
  };
  Object.defineProperty(globalThis, 'window', {
    configurable: true, value: { localStorage: mockStorage },
  });
  return { map, mockStorage };
}

describe('builder import safety', () => {
  it('never renders malformed link metadata as a React child', () => {
    const raw = { ...original, id: {}, name: { title: 'bad' }, createdAt: 'bad' };
    const encoded = LZString.compressToEncodedURIComponent(JSON.stringify(raw));
    for (const decoded of [
      decompressBuild(encoded, characters), decompressAdvancedBuild(encoded, characters, discs),
    ]) {
      assert.ok(decoded);
      assert.equal(typeof decoded.name, 'string');
      assert.equal(typeof decoded.id, 'string');
      assert.equal(Number.isFinite(decoded.createdAt), true);
    }
  });

  it('preserves an advanced rotation and the other builder’s draft across reload', () => {
    storage();
    const { rotation: _, ...basic } = original;
    assert.equal(saved.saveDraftBuildToStorage('basic', basic), true);
    assert.equal(saved.saveDraftBuildToStorage('advanced', original), true);
    assert.deepEqual(saved.loadDraftBuildFromStorage('advanced')?.data.rotation, rotation);
    assert.equal(saved.loadDraftBuildFromStorage('basic')?.data.rotation, undefined);
    assert.equal(saved.clearDraftBuildFromStorage('advanced'), true);
    assert.equal(saved.loadDraftBuildFromStorage('advanced'), null);
    assert.equal(saved.loadDraftBuildFromStorage('basic')?.name, original.name);
  });

  it('refuses to discard a malformed or unreadable draft map and reports write failures', () => {
    const { map, mockStorage } = storage();
    map.set(saved.ACTIVE_DRAFT_STORAGE_KEY, 'unreadable');
    assert.equal(saved.saveDraftBuildToStorage('basic', original), false);
    assert.equal(map.get(saved.ACTIVE_DRAFT_STORAGE_KEY), 'unreadable');
    map.clear();
    mockStorage.setItem = () => { throw new Error('quota'); };
    assert.equal(saved.saveDraftBuildToStorage('advanced', original), false);
    assert.equal(saved.savePresetsToStorage([]), false);
  });

  it('does not replace mixed unreadable bookmarks or evict a saved squad to make room', () => {
    const { map } = storage();
    const { record } = saved.upsertSavedPreset([], { ...original, mode: 'advanced' })!;
    const mixed = JSON.stringify([record, { advCode: 'truncated' }]);
    map.set(saved.SAVED_PRESETS_STORAGE_KEY, mixed);
    assert.equal(saved.readSavedPresetsForUpdate(), null);
    assert.equal(preserveDraftBeforeImport('advanced', original), false);
    assert.equal(map.get(saved.SAVED_PRESETS_STORAGE_KEY), mixed);

    const full = Array.from({ length: saved.MAX_SAVED_PRESETS }, (_, i) =>
      ({ ...record, id: 'slot-' + i, name: 'Saved ' + i }));
    const raw = JSON.stringify(full);
    map.set(saved.SAVED_PRESETS_STORAGE_KEY, raw);
    assert.equal(preserveDraftBeforeImport('advanced', original), false);
    assert.equal(map.get(saved.SAVED_PRESETS_STORAGE_KEY), raw);
  });

  it('does not silently preserve the previous squad’s rotation when Basic changes a seat', () => {
    const created = saved.upsertSavedPreset([], {
      ...original, mode: 'advanced', combatRotation: rotation,
    })!;
    const changed = createEmptyAdvancedBuild();
    changed.slots.vanguard.characterId = 144;
    const updated = saved.upsertSavedPreset(created.list, {
      id: created.record.id, mode: 'basic', name: created.record.name, slots: changed.slots,
    })!;
    assert.equal(updated.record.combatRotation, undefined);
  });

  it('recovers legacy draft rotations only when the original saved roster still matches', () => {
    const { map } = storage();
    const { record } = saved.upsertSavedPreset([], {
      ...original, mode: 'advanced', combatRotation: rotation,
    })!;
    saved.savePresetsToStorage([record]);
    map.set(saved.ACTIVE_DRAFT_STORAGE_KEY, JSON.stringify({ advanced: record }));
    assert.deepEqual(saved.loadDraftBuildFromStorage('advanced')?.data.rotation, rotation);
    const changed = createEmptyAdvancedBuild();
    changed.slots.vanguard.characterId = 144;
    map.set(saved.ACTIVE_DRAFT_STORAGE_KEY, JSON.stringify({
      advanced: { ...record, advCode: packAdvancedPresetCode(changed) },
    }));
    assert.equal(saved.loadDraftBuildFromStorage('advanced')?.data.rotation, undefined);
  });

  it('rejects broken imports and detaches shared IDs, but explicit saved links edit the local record', () => {
    storage();
    const local = saved.upsertSavedPreset([], {
      ...original, mode: 'advanced', combatRotation: rotation,
    })!;
    saved.savePresetsToStorage(local.list);
    const encoded = compressAdvancedBuild({ ...original, id: local.record.id });
    const query = (p: Record<string, string>) => new URLSearchParams(p);
    for (const mode of ['basic', 'advanced'] as const) {
      assert.equal(resolveBuilderImport(mode, query({})), undefined);
      for (const input of ['', 'not-a-code', encoded.slice(0, -10), compressAdvancedBuild(createEmptyAdvancedBuild())]) {
        assert.equal(resolveBuilderImport(mode, query({ b: input })), null);
      }
      const imported = resolveBuilderImport(mode, query({ b: encoded }));
      assert.ok(imported);
      assert.equal(imported.savedId, undefined);
      assert.equal(imported.name, original.name);
      assert.equal(imported.slots.vanguard.characterId, 103);
      assert.equal(resolveBuilderImport(mode, query({ char: '103' }))?.slots.vanguard.characterId, 103);
      assert.equal(resolveBuilderImport(mode, query({ char: '0' })), null);
      assert.equal(resolveBuilderImport(mode, query({ code: 'AAAAkAAAAIIAAACgzbADDADNgBgMADAGw22A' }))?.slots.vanguard.characterId, 144);
    }
    const adv = resolveBuilderImport('advanced', query({ saved: local.record.id }));
    assert.equal(adv?.savedId, local.record.id);
    assert.deepEqual(adv?.rotation, rotation);
    assert.deepEqual(resolveBuilderImport('advanced', query({ b: encoded }))?.rotation, rotation);
    assert.equal(resolveBuilderImport('advanced', query({ adv: packAdvancedPresetCode(original)! }))?.slots.vanguard.characterId, 103);
    assert.equal(resolveBuilderImport('advanced', query({ saved: 'missing' })), null);
  });

  it('makes a recoverable copy of unsaved work without overwriting the saved source', () => {
    const { mockStorage } = storage();
    const local = saved.upsertSavedPreset([], {
      ...original, mode: 'advanced', name: 'Original', combatRotation: rotation,
    })!;
    saved.savePresetsToStorage(local.list);
    const draft = { ...original, id: local.record.id };
    assert.equal(preserveDraftBeforeImport('advanced', draft), true);
    assert.equal(preserveDraftBeforeImport('advanced', draft), true);
    const updated = saved.loadSavedPresetsFromStorage();
    assert.equal(updated.length, 2);
    assert.equal(updated.find((r) => r.id === local.record.id)?.name, 'Original');
    assert.deepEqual(updated.find((r) => r.id !== local.record.id)?.combatRotation, rotation);
    mockStorage.setItem = () => { throw new Error('quota'); };
    assert.equal(preserveDraftBeforeImport('advanced', { ...draft, name: 'Changed' }), false);
    assert.deepEqual(saved.loadSavedPresetsFromStorage(), updated);
  });
});
