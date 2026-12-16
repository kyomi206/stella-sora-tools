import type { RoadmapItem } from './types.ts';

const MINUTE = 60_000;
const DAY = 24 * 60;

function duration(start: string, end: string) {
  // The game records a minute's last second (xx:xx:59) for inclusive cutoffs.
  const stamps = [start, end].map(Date.parse);
  const minutes = Math.max(0, Math.round((stamps[1] - stamps[0]) / MINUTE));
  const days = Math.floor(minutes / DAY);
  const hours = Math.floor((minutes % DAY) / 60);
  const rest = minutes % 60;
  return [
    days && `${days} ${days === 1 ? 'day' : 'days'}`,
    hours && `${hours}h`,
    rest && `${rest}m`,
  ].filter(Boolean).join(' ');
}

const formatters = new Map<string, Intl.DateTimeFormat>();

function getPopupFormatter(timezone: 'local' | 'server', localZone?: string) {
  const zone = timezone === 'server' ? 'America/Phoenix' : localZone;
  const key = zone ?? 'local';
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
      hourCycle: 'h23', timeZoneName: 'shortOffset', timeZone: zone,
    });
    formatters.set(key, formatter);
  }
  return formatter;
}

function formatInstant(iso: string, formatter: Intl.DateTimeFormat) {
  const parts = formatter.formatToParts(new Date(iso));
  return { date: parts.filter((part) => part.type !== 'timeZoneName').map((part) => part.value).join('').trim(), zone: parts.find((part) => part.type === 'timeZoneName')?.value };
}

export function getRoadmapPopupTime(iso: string, timezone: 'local' | 'server', localZone?: string) {
  const { date, zone } = formatInstant(iso, getPopupFormatter(timezone, localZone));
  return [date, zone].filter(Boolean).join(' ');
}

export function getRoadmapPopupSchedule(item: Pick<RoadmapItem, 'startDate' | 'endDate' | 'category'>, timezone: 'local' | 'server', localZone?: string) {
  const formatter = getPopupFormatter(timezone, localZone);
  const start = formatInstant(item.startDate, formatter);
  if (item.category === 'mainStory' || Date.parse(item.startDate) === Date.parse(item.endDate)) {
    return `${start.date} ${start.zone ?? ''}`.trim();
  }
  const end = formatInstant(item.endDate, formatter);
  const length = duration(item.startDate, item.endDate);
  return `${start.date}${start.zone !== end.zone ? ` ${start.zone}` : ''} – ${end.date} ${end.zone ?? ''}${length ? ` (${length})` : ''}`.trim();
}
