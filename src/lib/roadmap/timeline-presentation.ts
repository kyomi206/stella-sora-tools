import charactersJson from '../../data/characters.json' with { type: 'json' };
import { getDiscBySlugOrId, getDiscSlug, getExclusiveDiscForTrekker } from '../discs.ts';
import type { SSCharacter } from '../../types/index.ts';
import type { RoadmapItem } from './types.ts';

const CHARACTERS = charactersJson as Record<string, SSCharacter>;
const SWEETNESS_PLAY_ID = 'event-riot-of-blooms-dec26';
const SWEETNESS_SHOP_ID = 'event-sweetness-brewing-shop-dec26';

export interface RoadmapTimelineEntry {
  item: RoadmapItem;
  companion?: RoadmapItem;
  shop?: RoadmapItem;
  endDate: string;
}

export function isRoadmapShop(item: RoadmapItem): boolean {
  return item.id === SWEETNESS_SHOP_ID;
}

export function getRoadmapTargetHref(item: RoadmapItem): string | undefined {
  if (item.bannerType === 'character' && item.characterId) {
    const character = CHARACTERS[String(item.characterId)];
    if (character) return `/trekkers/${encodeURIComponent(character.name.EN)}`;
  }
  if (item.bannerType === 'disc' && item.discId) {
    const disc = getDiscBySlugOrId(String(item.discId));
    if (disc) return `/discs/${getDiscSlug(disc.name)}`;
  }
  return item.wikiUrl;
}

function confirmedCompanion(item: RoadmapItem, itemsById: Map<string, RoadmapItem>): RoadmapItem | undefined {
  if (item.category !== 'banners' || item.bannerType !== 'character' || !item.characterId) return;
  const bannerId = /^banner-gacha-(\d+)$/.exec(item.id);
  if (!bannerId) return;

  // The data's linked banner IDs differ by 10,000 (also used in lib/discs).
  // Exact windows and the local signature Disc must both match the linked ID.
  const disc = itemsById.get(`banner-gacha-${Number(bannerId[1]) + 10000}`);
  if (disc?.category !== 'banners' || disc.bannerType !== 'disc' || !disc.discId) return;
  if (disc.discId !== getExclusiveDiscForTrekker(item.characterId)?.discId) return;
  if (Date.parse(item.startDate) !== Date.parse(disc.startDate)) return;
  if (Date.parse(item.endDate) !== Date.parse(disc.endDate)) return;
  return disc;
}

export function buildRoadmapTimelineEntries(items: RoadmapItem[], schedule = items): RoadmapTimelineEntry[] {
  const itemsById = new Map(items.map((item) => [item.id, item]));
  const play = schedule.find((item) => item.id === SWEETNESS_PLAY_ID);
  const shop = schedule.find((item) => item.id === SWEETNESS_SHOP_ID);
  const linkedShop = play && shop && Date.parse(shop.startDate) === Date.parse(play.startDate) &&
    Date.parse(shop.endDate) > Date.parse(play.endDate) ? shop : undefined;
  const grouped = new Map<string, RoadmapTimelineEntry>();
  const consumed = new Set<string>();
  for (const item of items) {
    const companion = confirmedCompanion(item, itemsById);
    if (companion) {
      grouped.set(item.id, { item, companion, endDate: item.endDate });
      consumed.add(companion.id);
    }
  }
  return [...new Map(items.flatMap((match) => {
    if (consumed.has(match.id)) return [];
    // A shop match still jumps to its event. Only play time occupies the timeline.
    const item = isRoadmapShop(match) ? (linkedShop ? play : undefined) : match;
    if (!item) return [];
    const entry = grouped.get(item.id) ?? {
      item,
      endDate: item.endDate,
      ...(item.id === SWEETNESS_PLAY_ID && linkedShop ? { shop: linkedShop } : {}),
    };
    return [[item.id, entry] as const];
  })).values()];
}
