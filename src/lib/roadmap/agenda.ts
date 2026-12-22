import { ROADMAP_CATEGORIES } from '../../data/roadmap.ts';
import type { RoadmapItem } from './types.ts';

type AgendaTimeZone = 'server' | 'local';

const categoryOrder = new Map(ROADMAP_CATEGORIES.map(({ key }, i) => [key, i]));
const formatters = new Map<string, Intl.DateTimeFormat>();

export function formatRoadmapAgendaTime(date: string, timezone: AgendaTimeZone, localZone?: string) {
  const timeZone = timezone === 'server' ? 'America/Phoenix' : localZone;
  const key = timeZone ?? 'local';
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      weekday: 'short', month: 'short', day: 'numeric', year: 'numeric',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone,
    });
    formatters.set(key, formatter);
  }
  return formatter.format(new Date(date));
}

export function getRoadmapAgendaKind(item: RoadmapItem) {
  switch (item.category) {
    case 'banners': return item.bannerType === 'disc' ? 'Runic Disc banner' : 'Trekker banner';
    case 'bossBlitz': return 'Boss Blitz';
    case 'cataclysm': return 'Cataclysm Survivor';
    case 'mainStory': return 'Story release';
    case 'playableEvents': return 'Playable event';
    case 'events':
      if (item.shopFor) return 'Reward exchange';
      return 'Event';
  }
}

export function getRoadmapAgenda(items: readonly RoadmapItem[], now: number) {
  const ending: { item: RoadmapItem; at: number }[] = [];
  const starting: { item: RoadmapItem; at: number }[] = [];

  if (Number.isFinite(now)) {
    for (const item of items) {
      const start = Date.parse(item.startDate);
      const end = Date.parse(item.endDate);
      if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) continue;

      if (start > now) starting.push({ item, at: start });
      // Main Story is a release milestone in Timeline, not an expiring event.
      else if (end >= now && item.category !== 'mainStory') ending.push({ item, at: end });
    }
  }

  // Only break simultaneous starts/deadlines using their timeline section.
  const byTime = (a: { at: number; item: RoadmapItem }, b: { at: number; item: RoadmapItem }) =>
    a.at - b.at || categoryOrder.get(a.item.category)! - categoryOrder.get(b.item.category)! ||
    Number(!!b.item.headlineEvent) - Number(!!a.item.headlineEvent);
  return {
    ending: ending.sort(byTime).map(({ item }) => item),
    starting: starting.sort(byTime).map(({ item }) => item),
  };
}
