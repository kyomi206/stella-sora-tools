import { AlarmClock, CalendarDays, ChevronRight, Disc3, Store, Swords, UsersRound } from 'lucide-react';
import { useId, useState } from 'react';
import { formatRoadmapAgendaTime, getRoadmapAgenda, getRoadmapAgendaKind } from '@/lib/roadmap/agenda';
import type { RoadmapItem } from '@/lib/roadmap/types';

interface RoadmapAgendaProps {
  items: readonly RoadmapItem[];
  now: Date | null;
  timezone: 'server' | 'local';
  onJumpToItem?: (item: RoadmapItem) => void;
}

const PREVIEW_COUNT = 3;

function AgendaPortrait({ item, kind }: { item: RoadmapItem; kind: string }) {
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const src = item.imageUrl || item.bannerTabUrl;
  const Icon = kind === 'Reward exchange' ? Store : kind === 'Playable event' || kind === 'Boss Blitz'
    ? Swords : item.bannerType === 'disc' ? Disc3 : item.category === 'banners' ? UsersRound : CalendarDays;

  return src && failedSource !== src ? (
    <img
      src={src}
      alt=""
      loading="lazy"
      decoding="async"
      onError={() => setFailedSource(src)}
      className="size-10 shrink-0 rounded-full object-contain"
    />
  ) : (
    <Icon
      aria-hidden="true"
      className="size-10 shrink-0 rounded-full border border-border-subtle bg-surface-subtle p-2 text-muted-foreground"
    />
  );
}

function AgendaRow({
  item, dateField, timezone, onJumpToItem,
}: Pick<RoadmapAgendaProps, 'timezone' | 'onJumpToItem'> & {
  item: RoadmapItem;
  dateField: 'startDate' | 'endDate';
}) {
  const kind = getRoadmapAgendaKind(item);
  const date = item[dateField];

  return (
    <li className="relative flex min-w-0 items-center gap-3 px-3 py-2.5 sm:px-4">
      <AgendaPortrait item={item} kind={kind} />
      <header className="min-w-0 flex-1">
        <p className="text-xs font-medium text-muted-foreground">{kind}</p>
        <p className="mt-0.5 text-sm leading-snug font-semibold text-foreground">{item.title}</p>
        <time dateTime={date} className="mt-1 block text-sm leading-snug tabular-nums text-foreground">
          {formatRoadmapAgendaTime(date, timezone)}
        </time>
      </header>
      {onJumpToItem && (
        <button
          type="button"
          aria-label={`Find ${item.title} on timeline`}
          onClick={() => onJumpToItem(item)}
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none after:absolute after:inset-0 hover:bg-surface-subtle hover:text-foreground focus-visible:ring-2 focus-visible:ring-amber-400"
        >
          <ChevronRight className="size-4" aria-hidden="true" />
        </button>
      )}
    </li>
  );
}

function AgendaGroup({
  title, entries, dateField, timezone, onJumpToItem,
}: Pick<RoadmapAgendaProps, 'timezone' | 'onJumpToItem'> & {
  title: 'Ending soon' | 'Starts next';
  entries: RoadmapItem[];
  dateField: 'startDate' | 'endDate';
}) {
  const headingId = useId();
  const Icon = dateField === 'endDate' ? AlarmClock : CalendarDays;
  const remaining = entries.length - PREVIEW_COUNT;
  const renderRows = (rows: RoadmapItem[]) => rows.map((item) => (
    <AgendaRow key={item.id} item={item} dateField={dateField} timezone={timezone} onJumpToItem={onJumpToItem} />
  ));

  return (
    <section aria-labelledby={headingId} className="min-w-0 self-start rounded-xl border border-border bg-surface-card">
      <h3 id={headingId} className="flex items-center gap-2 border-b border-border-subtle px-3 py-2.5 text-sm font-bold text-foreground sm:px-4">
        <Icon aria-hidden="true" className="size-4 text-muted-foreground" />
        {title}
      </h3>
      {entries.length === 0 ? (
        <p className="px-3 py-4 text-sm text-muted-foreground sm:px-4">
          {dateField === 'endDate' ? 'Nothing is open in this view.' : 'No upcoming starts in this view.'}
        </p>
      ) : (
        <>
          <ul className="divide-y divide-border-subtle">{renderRows(entries.slice(0, PREVIEW_COUNT))}</ul>
          {remaining > 0 && (
            <details className="border-t border-border-subtle">
              <summary className="cursor-pointer rounded-b-xl px-3 py-3 text-sm font-medium text-foreground hover:bg-surface-subtle focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-400 sm:px-4">
                {dateField === 'endDate'
                  ? `See ${remaining} more ${remaining === 1 ? 'deadline' : 'deadlines'}`
                  : `See ${remaining} more ${remaining === 1 ? 'start' : 'starts'}`}
              </summary>
              <ul className="divide-y divide-border-subtle border-t border-border-subtle">
                {renderRows(entries.slice(PREVIEW_COUNT))}
              </ul>
            </details>
          )}
        </>
      )}
    </section>
  );
}

export function RoadmapAgenda({ items, now, timezone, onJumpToItem }: RoadmapAgendaProps) {
  const headingId = useId();
  const { ending, starting } = getRoadmapAgenda(items, now?.getTime() ?? NaN);

  return (
    <section aria-labelledby={headingId} className="flex min-w-0 flex-col gap-3">
      <header className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id={headingId} className="text-lg font-bold text-foreground">Agenda</h2>
        <p className="text-xs font-medium text-muted-foreground">
          {timezone === 'server' ? 'Server time (UTC−7)' : 'Device local time'}
        </p>
      </header>
      {now === null ? (
        <p className="text-sm text-muted-foreground">Loading schedule…</p>
      ) : ending.length + starting.length === 0 ? (
        <p className="rounded-xl border border-border bg-surface-card px-4 py-3 text-sm text-muted-foreground">
          No current or upcoming entries in this view. Past entries are still available in Timeline.
        </p>
      ) : (
        <section aria-label="Schedule highlights" className="grid gap-3 sm:grid-cols-2">
          <AgendaGroup title="Ending soon" entries={ending} dateField="endDate" timezone={timezone} onJumpToItem={onJumpToItem} />
          <AgendaGroup title="Starts next" entries={starting} dateField="startDate" timezone={timezone} onJumpToItem={onJumpToItem} />
        </section>
      )}
    </section>
  );
}
