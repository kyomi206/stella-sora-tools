import type { AdvancedTeamBuild } from '../../types/index.ts';
import { getResolvedCommunityPresetById } from '../community-presets.ts';
import { unpackAdvancedPresetCode } from '../preset-code.ts';
import type { SavedPresetRecord } from '../saved-presets.ts';
import { decompressAdvancedBuild } from '../share-link.ts';
import { compressAdvancedBuild, createEmptyAdvancedBuild } from '../utils.ts';

type Search = Pick<URLSearchParams, 'get' | 'toString'>;
interface DamageSelection {
  build: AdvancedTeamBuild | null;
  advancedHref: string;
  savedId: string;
  error?: string;
  starterName?: string;
}

const ADVANCED = '/builder/advanced';
const EMPTY: DamageSelection = { build: null, advancedHref: ADVANCED, savedId: '' };

/** Clear all previous sources so refresh, Edit and the visible selection agree. */
export function damageSelectionHref(search: Search, savedId: string): string {
  const next = new URLSearchParams(search.toString());
  for (const key of ['b', 'preset', 'saved', 'char']) next.delete(key);
  if (savedId) next.set('saved', savedId);
  return next.size ? '/damage?' + next : '/damage';
}

export function resolveDamageSelection(
  search: Search,
  saved: SavedPresetRecord[],
  characters: Record<string, { name: { EN: string } }>,
  discs: Record<string, unknown>
): DamageSelection {
  const encoded = search.get('b');
  const presetId = search.get('preset');
  const savedId = search.get('saved');
  const characterId = search.get('char');
  let selection: DamageSelection;

  if (encoded !== null) {
    // Older Advanced links left literal "+" in the LZ payload.
    const code = encoded.replace(/ /g, '+');
    const build = decompressAdvancedBuild(code, characters, discs);
    if (!build) return { ...EMPTY, error: 'This build link is invalid or incomplete.' };
    selection = { build, savedId: '', advancedHref: ADVANCED + '?b=' + encodeURIComponent(code) };
  } else if (presetId !== null) {
    const preset = getResolvedCommunityPresetById(presetId);
    if (!preset) return { ...EMPTY, error: 'This community build is no longer available.' };
    selection = {
      build: {
        ...preset.advData, id: preset.id, name: preset.title, createdAt: 0,
        ...(preset.combatRotation ? { rotation: preset.combatRotation } : {}),
      },
      savedId: '',
      advancedHref: ADVANCED + '?community=' + encodeURIComponent(preset.id),
    };
  } else if (savedId !== null) {
    const record = saved.find(item => item.id === savedId);
    if (!record) return { ...EMPTY, error: 'This saved build isn’t available on this device.' };
    const data = unpackAdvancedPresetCode(record.advCode, characters, discs);
    if (!data) return { ...EMPTY, error: 'This saved build could not be read.' };
    selection = {
      build: {
        ...data, id: record.id, name: record.name, createdAt: record.createdAt,
        ...(record.combatRotation ? { rotation: record.combatRotation } : {}),
      },
      savedId: record.id,
      advancedHref: ADVANCED + '?saved=' + encodeURIComponent(record.id),
    };
  } else if (characterId !== null) {
    if (!Object.hasOwn(characters, characterId)) {
      return { ...EMPTY, error: 'This Trekker could not be found.' };
    }
    const starterName = characters[characterId].name.EN;
    const build = createEmptyAdvancedBuild();
    build.name = starterName + ' starter';
    build.slots.vanguard.characterId = Number(characterId);
    selection = {
      build, starterName, savedId: '',
      advancedHref: ADVANCED + '?b=' + encodeURIComponent(compressAdvancedBuild(build)),
    };
  } else {
    return EMPTY;
  }

  if (!selection.build || !Object.values(selection.build.slots).some(slot => slot.characterId !== null)) {
    return { ...selection, build: null, error: 'Add a Trekker to this build to calculate damage.' };
  }
  return selection;
}
