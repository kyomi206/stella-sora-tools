'use client';

import { memo, useState } from 'react';
import Link from 'next/link';
import { Disc3, UserRound } from 'lucide-react';
import { getTrekkerImageUrl } from '@/lib/wikitide';
import type { RoadmapItem } from '@/lib/roadmap/types';
import { getRoadmapTargetHref, type RoadmapTimelineEntry } from '@/lib/roadmap/timeline-presentation';
import './roadmap-featured-card.css';

const DATE_FORMAT = {
  server: new Intl.DateTimeFormat('en-US', { timeZone: 'America/Phoenix', month: 'short', day: 'numeric' }),
  local: new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }),
};

const TIME_FORMAT = {
  server: new Intl.DateTimeFormat('en-US', { timeZone: 'America/Phoenix', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }),
  local: new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }),
};

interface FeaturedCardProps {
  entry: RoadmapTimelineEntry;
  left: number;
  width: number;
  top: number;
  isOngoing: boolean;
  timezone: 'server' | 'local';
  stickyInset: number;
  isSelected?: boolean;
}

type Timezone = FeaturedCardProps['timezone'];

function cutoffParts(value: string, timezone: Timezone) {
  const instant = Date.parse(value);
  return { day: DATE_FORMAT[timezone].format(instant), time: TIME_FORMAT[timezone].format(instant) };
}

function Cutoff({ value, label, timezone }: { value: string; label: string; timezone: Timezone }) {
  const { day, time } = cutoffParts(value, timezone);
  return (
    <span className="roadmap-featured-cutoff">
      <span>{label}</span>
      <time dateTime={value}>{day} <span className="roadmap-featured-time">{time}</span></time>
    </span>
  );
}

function BannerArt({ item }: { item: RoadmapItem }) {
  const isDisc = item.bannerType === 'disc';
  const fallback = isDisc ? item.bannerTabUrl : item.characterId ? getTrekkerImageUrl(item.characterId) : undefined;
  const first = item.imageUrl ?? fallback;
  const [attempt, setAttempt] = useState(0);
  const src = attempt === 0 ? first : attempt === 1 && fallback !== first ? fallback : undefined;
  return (
    <span className="roadmap-featured-art" data-disc={isDisc || undefined} aria-hidden="true">
      {src ? (
        <img
          src={src}
          alt=""
          width={34}
          height={34}
          className="roadmap-featured-image"
          loading="lazy"
          decoding="async"
          draggable={false}
          referrerPolicy="no-referrer"
          onError={() => setAttempt(attempt + 1)}
        />
      ) : isDisc ? <Disc3 size={17} /> : <UserRound size={17} />}
      {item.element && <img className="roadmap-featured-element" src={`/ss-element/${item.element}.webp`} alt="" width={13} height={13} draggable={false} />}
    </span>
  );
}

function FeaturedTitle({ item, label, art }: { item: RoadmapItem; label: string; art?: boolean }) {
  const href = getRoadmapTargetHref(item);
  const name = item.characterName ?? item.discName ?? item.title;
  if (item.rateUp5Star && item.rateUp5Star.length > 1) {
    return (
      <span className="roadmap-featured-target roadmap-featured-multi">
        {art && <BannerArt item={item} />}
        <span className="roadmap-featured-labels">
          <span className="roadmap-featured-kind">{label}</span>
          {item.rateUp5Star.map((unit) => {
            const unitHref = getRoadmapTargetHref({
              ...item,
              ...(item.bannerType === 'character' ? { characterId: unit.id } : { discId: unit.id }),
            });
            return unitHref ? (
              <Link key={unit.id} href={unitHref} prefetch={false}
                aria-label={`${label}: ${unit.name}`} data-roadmap-portion={item.id}
                className="roadmap-featured-name">{unit.name}</Link>
            ) : <span key={unit.id} className="roadmap-featured-name">{unit.name}</span>;
          })}
        </span>
      </span>
    );
  }
  const body = (
    <>
      {art && <BannerArt item={item} />}
      <span className="roadmap-featured-labels">
        <span className="roadmap-featured-kind">{label}</span>
        <span className="roadmap-featured-name">{name}</span>
      </span>
    </>
  );
  if (!href) return <span className="roadmap-featured-target">{body}</span>;
  const external = href.startsWith('https://');
  return (
    <Link
      href={href}
      prefetch={false}
      target={external ? '_blank' : undefined}
      rel={external ? 'noopener noreferrer' : undefined}
      aria-label={`${label}: ${name}`}

      data-roadmap-portion={item.id}
      className="roadmap-featured-target"
    >
      {body}
    </Link>
  );
}

export const RoadmapFeaturedCard = memo(function RoadmapFeaturedCard({
  entry, left, width, top, timezone, isOngoing, stickyInset, isSelected,
}: FeaturedCardProps) {
  const { item, companion, shop } = entry;
  const banner = item.category === 'banners';
  const start = cutoffParts(item.startDate, timezone);
  const end = cutoffParts(item.endDate, timezone);
  const shopEnd = shop && cutoffParts(shop.endDate, timezone);
  const eventHref = !banner && getRoadmapTargetHref(item);
  const zones = timezone === 'server' ? ' server time' : ' local time';
  const rangeLabel = `${item.title}${companion ? ` and ${companion.title}` : ''}${isOngoing ? ', active' : ''}; opens ${start.day}, ${start.time}${zones}; ${shop ? 'play ends' : 'cutoff'} ${end.day}, ${end.time}${zones}${
    shopEnd ? `; shop opens with the event and closes ${shopEnd.day}, ${shopEnd.time}${zones}` : ''
  }`;

  return (
    <div
      data-roadmap-item={item.id}
      data-roadmap-featured={banner ? 'banner' : item.category === 'playableEvents' ? 'play' : 'other'}
      data-selected={isSelected || undefined}
      data-ongoing={isOngoing || undefined}
      data-category={item.category}
      role="group"
      tabIndex={0}
      aria-label={rangeLabel}
      className={banner ? 'roadmap-featured roadmap-duration' : 'roadmap-featured roadmap-featured-event roadmap-duration'}
      style={{ left, width, top }}
    >
      <div
        className="roadmap-featured-segment"
        data-pair={companion ? true : undefined}
        style={{ width }}
      >
        <div className="roadmap-featured-body" style={{ left: stickyInset }}>
          {banner ? (
            <>
              <FeaturedTitle item={item} art label={item.bannerType === 'disc' ? 'Runic Disc' : 'Trekker'} />
              {companion && <FeaturedTitle item={companion} art label="Runic Disc" />}
              <Cutoff value={item.endDate} timezone={timezone} label="Cutoff" />
            </>
          ) : (
            <div className="roadmap-event-label">
              {eventHref ? (
                <Link href={eventHref} prefetch={false} target="_blank" rel="noopener noreferrer" className="roadmap-event-title">
                  {item.title}
                </Link>
              ) : <span className="roadmap-event-title">{item.title}</span>}
              <span className="roadmap-event-date">
                <time dateTime={item.startDate}>{start.day}</time>{' – '}<time dateTime={item.endDate}>{end.day}</time>
              </span>
            </div>
          )}
        </div>
      </div>

    </div>
  );
});
