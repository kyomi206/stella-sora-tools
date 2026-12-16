import type { RoadmapItem } from './types';

const THIRTY_DAYS_MS = 30 * 86_400_000;

export function getRoadmapRangeEnd(nowMs: number, lastScheduledEnd: number | null): number {
  return Math.max(nowMs + THIRTY_DAYS_MS, lastScheduledEnd ?? nowMs);
}

export function getRoadmapSearchResults(items: RoadmapItem[], query: string): RoadmapItem[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return items;

  return items
    .filter(({ title, subtitle, characterName, bossName, description }) =>
      [title, subtitle, characterName, bossName, description].some((value) =>
        value?.toLowerCase().includes(needle),
      ),
    )
    .sort((a, b) => Date.parse(a.startDate) - Date.parse(b.startDate));
}
