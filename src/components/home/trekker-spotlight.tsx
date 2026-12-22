'use client';

import { useEffect, useState } from 'react';
import { ChevronRight, Users } from 'lucide-react';
import Link from 'next/link';
import charactersData from '@/data/characters.json';
import { getTrekkerAvatarUrl } from '@/data/roadmap';
import { SSCharacter } from '@/types';
import { getTrekkerImageUrl } from '@/lib/wikitide';
import { RarityStars } from '@/components/ui/rarity-stars';

const CHAR_LIST = Object.values(charactersData as Record<string, SSCharacter>);

function SpotlightAvatar({ characterId }: { characterId?: number }) {
  const [source, setSource] = useState<'avatar' | 'portrait' | 'placeholder'>('avatar');
  return (
    <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-full bg-surface-subtle sm:size-16">
      {characterId && source !== 'placeholder' ? (
        <img
          src={source === 'avatar' ? getTrekkerAvatarUrl(characterId) : getTrekkerImageUrl(characterId)}
          alt=""
          width={80}
          height={80}
          decoding="async"
          draggable={false}
          referrerPolicy="no-referrer"
          className={`size-14 rounded-full sm:size-16 ${source === 'avatar' ? 'object-contain' : 'rounded-full object-cover object-top'}`}
          onError={() => setSource(source === 'avatar' ? 'portrait' : 'placeholder')}
        />
      ) : (
        <span className="grid size-14 place-items-center rounded-full bg-surface-subtle sm:size-16">
          <Users className="size-5 text-text-muted" aria-hidden="true" />
        </span>
      )}
    </span>
  );
}

export function TrekkerSpotlight() {
  const [featuredIndex, setFeaturedIndex] = useState<number | null>(null);

  useEffect(() => {
    if (!CHAR_LIST.length) return;
    const now = new Date();
    // Count calendar days, not elapsed local hours across daylight-saving changes.
    const dayOfYear =
      (Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(now.getFullYear(), 0, 0)) / 86_400_000;
    setFeaturedIndex(dayOfYear % CHAR_LIST.length);
  }, []);

  const featured = featuredIndex === null ? null : CHAR_LIST[featuredIndex];

  return (
    <Link
      href={featured ? `/trekkers/${encodeURIComponent(featured.name.EN)}` : '/trekkers'}
      aria-label={featured ? `View ${featured.name.EN} in the Trekker Encyclopedia` : 'Browse the Trekker Encyclopedia'}
      className="home-spotlight group"
    >
      <SpotlightAvatar key={featured?.id} characterId={featured?.id} />
      <span className="flex min-w-0 flex-1 flex-col items-start gap-1">
        <span className="home-kicker">
          Trekker of the Day
        </span>
        <span className="text-balance text-[1rem] text-text font-bold leading-tight tracking-tight group-hover:underline group-focus-visible:underline sm:text-lg">
          {featured?.name.EN ?? 'Trekker Encyclopedia'}
        </span>
        {featured && (
          <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs font-medium text-text-muted">
            <img src={`/ss-element/${featured.element}.webp`} alt="" width={16} height={16} className="size-4 shrink-0" />
            <span>{featured.element} · {featured.class}</span>
            <RarityStars count={featured.star} size="sm" />
          </span>
        )}
      </span>
      <ChevronRight className="size-4 shrink-0 text-text-muted" aria-hidden="true" />
    </Link>
  );
}
