import characters from '../data/characters.json' with { type: 'json' };
import discs from '../data/discs.json' with { type: 'json' };
import type { AdvancedTeamBuild, TeamBuild } from '../types/index.ts';
import { getResolvedCommunityPresetById } from './community-presets.ts';
import { unpackAdvancedPresetCode, unpackPresetCode } from './preset-code.ts';
import {
  getSavedPresetById,
  hasAnyBuildContent,
  loadSavedPresetsFromStorage,
  MAX_PRESET_NAME_LENGTH,
  MAX_SAVED_PRESETS,
  readSavedPresetsForUpdate,
  savePresetsToStorage,
  upsertSavedPreset,
  type SavedPresetMode,
} from './saved-presets.ts';
import { decompressAdvancedBuild, decompressBuild, MAX_ENCODED_LENGTH } from './share-link.ts';
import { createEmptyAdvancedBuild } from './utils.ts';

export const BUILDER_QUERY_KEYS = ['saved', 'community', 'adv', 'code', 'preset', 'b', 'vanguard', 'char'] as const;

export type BuilderImport = Pick<TeamBuild, 'slots'> &
  Partial<Omit<AdvancedTeamBuild, 'slots' | 'id' | 'createdAt'>> & { savedId?: string };

// Only an explicit local lookup may carry a writable bookmark ID. A share link
// can contain the sender's ID, including one that happens to exist here.
export function resolveBuilderImport(
  mode: SavedPresetMode,
  params: URLSearchParams
): BuilderImport | null | undefined {
  const key = BUILDER_QUERY_KEYS.find((name) => params.has(name));
  if (!key) return undefined;
  const value = params.get(key);
  if (!value || value.length > MAX_ENCODED_LENGTH) return null;

  const advanced = mode === 'advanced';
  let incoming: BuilderImport | null = null;

  if (key === 'saved') {
    const record = getSavedPresetById(loadSavedPresetsFromStorage(), value);
    if (!record) return null;
    const data = unpackAdvancedPresetCode(record.advCode);
    if (data) {
      incoming = { ...data, name: record.name, savedId: record.id, rotation: record.combatRotation };
    }
  } else if (key === 'community') {
    const preset = getResolvedCommunityPresetById(value);
    if (preset) {
      incoming = { ...preset.advData, name: preset.title, rotation: preset.combatRotation ?? undefined };
    }
  } else if (key === 'vanguard' || key === 'char') {
    if (!Object.hasOwn(characters, value)) return null;
    const { slots } = createEmptyAdvancedBuild();
    slots.vanguard.characterId = Number(value);
    incoming = { slots };
  } else {
    // Older links sometimes used literal + in base64, which URLSearchParams reads as a space.
    const code = value.replaceAll(' ', '+');
    if (key === 'b') {
      const decoded = advanced
        ? decompressAdvancedBuild(code, characters, discs)
        : decompressBuild(code, characters);
      if (decoded) {
        const { id: _id, createdAt: _createdAt, ...content } = decoded;
        incoming = content;
      }
    }
    if (!incoming && advanced) incoming = unpackAdvancedPresetCode(code);
    if (!incoming && key !== 'adv') {
      const slots = unpackPresetCode(code);
      if (slots) incoming = { slots };
    }
  }

  if (!incoming) return null;
  if (incoming.name) incoming.name = Array.from(incoming.name).slice(0, MAX_PRESET_NAME_LENGTH).join('');
  if (!advanced) {
    const { slots, name, savedId } = incoming;
    incoming = { slots, name, savedId };
  }
  return hasAnyBuildContent(incoming) ? incoming : null;
}

// A confirmed switch keeps unsaved work recoverable in Saved Squads. Never
// save over a prior bookmark or silently evict the oldest one to make room.
export function preserveDraftBeforeImport(
  mode: SavedPresetMode,
  draft: TeamBuild & Partial<AdvancedTeamBuild>
): boolean {
  const list = readSavedPresetsForUpdate();
  if (!list) return false;
  const result = upsertSavedPreset(list, {
    ...draft, mode, forceNew: true, combatRotation: draft.rotation,
  });
  if (!result) return false;
  const { record } = result;
  if (list.some((item) =>
    item.advCode === record.advCode && item.name === record.name &&
    JSON.stringify(item.combatRotation) === JSON.stringify(record.combatRotation)
  )) return true;
  return list.length < MAX_SAVED_PRESETS && savePresetsToStorage(result.list);
}
