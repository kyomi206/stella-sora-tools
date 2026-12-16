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
    <span className="grid min-h-16 w-14 shrink-0 place-items-center sm:min-h-24 sm:w-20">
      {characterId && source !== 'placeholder' ? (
        <img
          src={source === 'avatar' ? getTrekkerAvatarUrl(characterId) : getTrekkerImageUrl(characterId)}
          alt=""
          width={80}
          height={80}
          decoding="async"
          draggable={false}
          referrerPolicy="no-referrer"
          className={`size-14 sm:size-20 ${source === 'avatar' ? 'object-contain' : 'rounded-full object-cover object-top'}`}
          onError={() => setSource(source === 'avatar' ? 'portrait' : 'placeholder')}
        />
      ) : (
        <span className="grid size-14 place-items-center rounded-full bg-surface-subtle sm:size-20">
          <Users className="size-5 text-slate-600" aria-hidden="true" />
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
      className="group flex min-w-0 items-center gap-2.5 px-3 py-2 transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-amber-400 sm:gap-3 sm:px-4 sm:py-3"
    >
      <SpotlightAvatar key={featured?.id} characterId={featured?.id} />
      <span className="flex min-w-0 flex-1 flex-col items-start gap-1">
        <span className="bg-(--color-navy) py-0.5 pl-2 pr-4 text-xs font-semibold leading-5 whitespace-nowrap text-white [clip-path:polygon(0_0,100%_0,calc(100%-0.5rem)_100%,0_100%)]">
          Trekker of the Day
        </span>
        <span className="text-balance text-base font-bold leading-tight tracking-tight group-hover:underline group-focus-visible:underline sm:text-lg">
          {featured?.name.EN ?? 'Trekker Encyclopedia'}
        </span>
        {featured && (
          <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs font-medium text-slate-600">
            <img src={`/ss-element/${featured.element}.webp`} alt="" width={16} height={16} className="size-4 shrink-0" />
            <span>{featured.element} · {featured.class}</span>
            <RarityStars count={featured.star} size="sm" />
          </span>
        )}
      </span>
      <ChevronRight className="size-4 shrink-0 text-slate-600" aria-hidden="true" />
    </Link>
  );
}
