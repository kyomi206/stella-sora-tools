import { unpackAdvancedPresetCode } from './preset-code.ts';
import { hasAnyBuildContent, type SavedPresetMode } from './saved-presets.ts';

export function getLatestDraftMode(raw: string | null): SavedPresetMode | null {
  if (!raw) return null;
  let map: unknown;
  try {
    map = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!map || typeof map !== 'object' || Array.isArray(map)) return null;

  let latestMode: SavedPresetMode | null = null;
  let latestTime = 0;
  for (const mode of ['basic', 'advanced'] as const) {
    const entry = (map as Record<string, unknown>)[mode];
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const { advCode, updatedAt } = entry as Record<string, unknown>;
    if (typeof advCode !== 'string' || typeof updatedAt !== 'number' ||
      !Number.isSafeInteger(updatedAt) || updatedAt <= latestTime) continue;

    const build = unpackAdvancedPresetCode(advCode);
    // Basic restores just the Trekker slots, not the Advanced-only settings.
    if (!build || !hasAnyBuildContent(mode === 'basic' ? { slots: build.slots } : build)) continue;

    latestMode = mode;
    latestTime = updatedAt;
  }
  return latestMode;
}
