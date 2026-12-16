'use client';

import { Suspense, useEffect, useMemo, useState, type Dispatch, type SetStateAction } from 'react';
import { useSearchParams } from 'next/navigation';
import charactersData from '@/data/characters.json';
import type { SSCharacter } from '@/types';
import { calculateAffinityReq, getAffinityProgress, getCumulativeExp } from '@/data/affinity';
import { STELLA_SORA_GIFTS, GIFT_FAMILIES, getCharacterFavoriteFamilies, isGiftLovedBy, getGiftEffectiveExp, getFavoriteGiftTopUp } from '@/data/gifts';
import { TrekkerPickerModal } from '@/components/builder/trekker-picker-modal';
import { RarityStars } from '@/components/ui/rarity-stars';
import { cn } from '@/lib/utils';
import { getTrekkerImageUrl } from '@/lib/wikitide';
import { BondGiftGrid } from './bond-gift-grid';
import './bond.css';

const LEVELS = Array.from({ length: 99 }, (_, index) => index + 1);
const MILESTONES = [5, 10, 20, 30, 50, 70, 99];
const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'favorites', label: 'Favorites' },
  { value: 5, label: '5-Star Exquisite Gift' },
  { value: 4, label: '4-Star Rare Gift' },
  { value: 3, label: '3-Star Common Gift' },
] as const;

const panelClass = 'min-w-0 rounded-2xl border border-border bg-surface-card p-3.5 sm:p-4';
const fieldClass = 'mt-1 block min-h-10 w-full min-w-0 rounded-lg border border-border bg-surface-subtle px-2 text-sm text-foreground tabular-nums focus-visible:ring-2 focus-visible:ring-amber-400';
const buttonClass = 'min-h-9 rounded-lg border border-border bg-surface-subtle px-2.5 py-1.5 text-xs font-semibold text-foreground hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-amber-400';

function BondQuerySync({
  characters,
  setSelectedCharId,
}: {
  characters: Record<string, SSCharacter>;
  setSelectedCharId: Dispatch<SetStateAction<number>>;
}) {
  const searchParams = useSearchParams();

  useEffect(() => {
    const charQuery = searchParams.get('id') || searchParams.get('char');
    if (charQuery && characters[charQuery]) {
      setSelectedCharId(Number(charQuery));
    }
  }, [searchParams, characters, setSelectedCharId]);

  return null;
}

export function BondClient() {
  const characters = charactersData as Record<string, SSCharacter>;
  const charList = useMemo(() => Object.values(characters), [characters]);

  const [selectedCharId, setSelectedCharId] = useState<number>(charList[0]?.id || 103);
  const [currentLevel, setCurrentLevel] = useState<number>(1);
  const [targetLevel, setTargetLevel] = useState<number>(20);
  const [currentExp, setCurrentExp] = useState<number | ''>('');
  const maxCurrentExp = getCumulativeExp(currentLevel + 1) - getCumulativeExp(currentLevel) - 1;
  const changeCurrentLevel = (level: number) => {
    if (level === currentLevel) return;
    setCurrentLevel(level);
    setCurrentExp('');
    if (level >= targetLevel) setTargetLevel(level + 1);
  };

  // Filter tab for the gifts list
  const [giftFilter, setGiftFilter] = useState<'all' | 'favorites' | 5 | 4 | 3>('all');

  // Gift allocated amounts { [giftId]: count }
  const [giftCounts, setGiftCounts] = useState<Record<string, number>>({});

  const selectedChar = characters[String(selectedCharId)] || charList[0];

  // Calculation results
  const expStats = useMemo(() => {
    return calculateAffinityReq(currentLevel, currentExp || 0, targetLevel);
  }, [currentLevel, currentExp, targetLevel]);

  const favoriteGifts = useMemo(() => {
    return STELLA_SORA_GIFTS.filter((g) => isGiftLovedBy(g, selectedChar.id));
  }, [selectedChar.id]);

  // Total EXP provided by allocated gifts
  const totalExpProvided = useMemo(() => {
    return STELLA_SORA_GIFTS.reduce((sum, gift) => {
      const count = giftCounts[gift.id] || 0;
      if (count <= 0) return sum;
      const effectiveExp = getGiftEffectiveExp(gift, selectedChar.id);
      return sum + count * effectiveExp;
    }, 0);
  }, [giftCounts, selectedChar.id]);

  const overflowExp = Math.max(0, totalExpProvided - expStats.neededExp);
  const remainingExp = Math.max(0, expStats.neededExp - totalExpProvided);

  const progressPct = getAffinityProgress(totalExpProvided, expStats.neededExp);

  const totalGiftsCount = useMemo(() => {
    return Object.values(giftCounts).reduce((sum, c) => sum + (c || 0), 0);
  }, [giftCounts]);

  const daysNeeded = Math.ceil(totalGiftsCount / 10);

  // Stepper handlers
  const updateGiftCount = (giftId: string, amount: number) => {
    const valid = Math.max(0, Math.floor(amount || 0));
    setGiftCounts((prev) => ({
      ...prev,
      [giftId]: valid,
    }));
  };

  const canFillFavorites = remainingExp > 0 && favoriteGifts.length > 0;
  const autoFillFavorites = () => {
    if (!canFillFavorites) return;
    const additions = getFavoriteGiftTopUp(selectedChar.id, remainingExp);
    setGiftCounts((prev) => {
      const next = { ...prev };
      for (const [id, amount] of Object.entries(additions)) {
        next[id] = (next[id] ?? 0) + amount;
      }
      return next;
    });

  };

  // Filtered gifts to display
  const displayedGifts = useMemo(() => {
    if (giftFilter === 'favorites') {
      return favoriteGifts;
    }
    if (giftFilter === 'all') {
      return STELLA_SORA_GIFTS;
    }
    return STELLA_SORA_GIFTS.filter((g) => g.rarity === giftFilter);
  }, [giftFilter, favoriteGifts]);

  const [pickerOpen, setPickerOpen] = useState(false);
  const favoriteFamilies = getCharacterFavoriteFamilies(selectedChar.id).map((family) => GIFT_FAMILIES[family].label);
  const selectedGifts = STELLA_SORA_GIFTS.filter((gift) => giftCounts[gift.id] > 0);
  const { neededExp } = expStats;
  const targetMet = remainingExp === 0;

  return (
    <div className="mx-auto w-full max-w-7xl px-3.5 py-4 text-foreground sm:px-6 sm:py-6">
      <Suspense fallback={null}>
        <BondQuerySync characters={characters} setSelectedCharId={setSelectedCharId} />
      </Suspense>
      <header className="mb-3.5 sm:mb-5">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Affinity Calculator</h1>
        <p className="mt-1 text-xs text-slate-600 sm:text-sm">Plan the gifts you’ll send to reach your target.</p>
      </header>

      <div className="grid min-w-0 items-start gap-3 lg:grid-cols-[minmax(15.5rem,1fr)_minmax(0,2fr)] lg:gap-4">
        <div className="grid min-w-0 gap-3">
          <section aria-label="Selected Trekker" className={cn(panelClass, 'flex min-w-0 items-center gap-2.5 p-2.5 lg:grid lg:grid-cols-[minmax(4rem,.8fr)_minmax(0,1fr)] lg:gap-3')}>
            <img
              src={getTrekkerImageUrl(selectedChar.id)}
              alt=""
              width={96}
              height={118}
              className="size-12 shrink-0 rounded-full border border-amber-400 bg-surface-subtle object-cover object-[center_22%] lg:row-span-2 lg:h-auto lg:w-full lg:aspect-[4/5] lg:rounded-xl lg:object-top"
            />
            <div className="min-w-0 flex-1 lg:self-end">
              <h2 className="text-base font-bold leading-tight lg:text-xl">{selectedChar.name.EN}</h2>
              {favoriteFamilies.length > 0 ? (
                <p className="mt-0.5 text-[11px] leading-snug text-slate-600 sm:text-xs">
                  Loves {favoriteFamilies.join(' · ')}<br />
                  <strong className="bond-positive">+50% Affinity EXP</strong>
                </p>
              ) : (
                <p className="mt-0.5 text-xs text-slate-600">No favorite gifts listed.</p>
              )}
            </div>
            <button type="button" className={cn(buttonClass, 'shrink-0 lg:col-start-2 lg:self-start lg:justify-self-start')} onClick={() => setPickerOpen(true)}>
              Switch Trekker
            </button>
          </section>

          <section aria-labelledby="bond-milestone" className={panelClass}>
            <h2 id="bond-milestone" className="text-sm font-bold">Affinity Milestone</h2>
            <div className="mt-2 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.35fr)] gap-1.5 sm:gap-2">
              <label className="min-w-0 text-[11px] font-semibold text-slate-600">
                Current level
                <select aria-label="Current level" className={fieldClass} value={currentLevel} onChange={(event) => changeCurrentLevel(Number(event.target.value))}>
                  {LEVELS.slice(0, -1).map((level) => <option key={level} value={level}>{level}</option>)}
                </select>
              </label>
              <label className="min-w-0 text-[11px] font-semibold text-slate-600">
                Target level
                <select aria-label="Target level" className={fieldClass} value={targetLevel} onChange={(event) => setTargetLevel(Number(event.target.value))}>
                  {LEVELS.slice(currentLevel).map((level) => <option key={level} value={level}>{level}</option>)}
                </select>
              </label>
              <label className="min-w-0 text-[11px] font-semibold text-slate-600">
                <span>EXP earned <span className="hidden min-[390px]:inline">at Lv. {currentLevel}</span></span>
                <input
                  aria-label={`EXP earned at Lv. ${currentLevel}`}
                  className={fieldClass}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={maxCurrentExp}
                  title={`Up to ${maxCurrentExp.toLocaleString()} EXP at this level`}
                  placeholder="0"
                  value={currentExp}
                  onChange={(event) => {
                    const value = event.currentTarget.valueAsNumber;
                    setCurrentExp(Number.isFinite(value) ? Math.min(maxCurrentExp, Math.max(0, Math.floor(value))) : '');
                  }}
                />
              </label>
            </div>
            <div role="group" aria-label="Quick milestone targets" className="mt-2.5 flex flex-wrap gap-1">
              {MILESTONES.map((level) => (
                <button key={level} type="button" disabled={level <= currentLevel} aria-pressed={level === targetLevel}
                  onClick={() => setTargetLevel(level)}
                  className={cn(buttonClass, 'min-h-7 px-1.5 py-1 disabled:opacity-40', level === targetLevel && 'border-amber-500/70 bg-amber-500/20')}
                >Lv. {level}</button>
              ))}
            </div>
          </section>
        </div>

        <div className="grid min-w-0 gap-3">
          <section aria-labelledby="bond-results" className={cn(panelClass, targetMet ? 'border-t-emerald-500/70 border-t-2' : 'border-t-teal-500/60 border-t-2')}>
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <h2 id="bond-results" className="text-sm font-bold">Affinity EXP</h2>
              {targetMet && <span role="status" className="rounded-full border border-emerald-600/30 bg-emerald-500/10 px-2 py-0.5 text-xs font-semibold bond-positive">Target Met</span>}
            </div>
            <p className="mt-1.5 flex flex-wrap items-baseline gap-x-1.5 tabular-nums">
              <strong className="text-2xl font-bold tracking-tight sm:text-3xl">{totalExpProvided.toLocaleString()}</strong>
              <span className="text-xs text-slate-600">/ {neededExp.toLocaleString()} EXP</span>
            </p>
            <div className="flex flex-wrap justify-between gap-x-2 text-xs text-slate-600 tabular-nums">
              <span>Lv. {currentLevel} → Lv. {targetLevel}</span>
              <span>
                {targetMet
                  ? (overflowExp > 0 ? `(+${overflowExp.toLocaleString()} EXP overflow)` : '100% Complete')
                  : <><span>{remainingExp.toLocaleString()} EXP remaining</span><span aria-hidden="true"> · </span><span>{progressPct}% Complete</span></>}
              </span>
            </div>
            <progress aria-label="Affinity target progress" className="bond-progress mt-2 block h-1.5 w-full overflow-hidden rounded-full" max={100} value={progressPct} />

            <div className="my-2.5 flex flex-wrap gap-2">
              <button
                type="button"
                aria-disabled={!canFillFavorites}
                aria-describedby="bond-gift-fill-help"
                onClick={autoFillFavorites}
                className="min-h-10 rounded-lg border border-amber-600 bg-amber-500 px-3 text-xs font-bold !text-[#1c1508] hover:bg-amber-400 focus-visible:ring-2 focus-visible:ring-amber-400 aria-disabled:cursor-not-allowed aria-disabled:opacity-55"
              >Fill with Favorites</button>
              <button type="button" onClick={() => setGiftCounts({})} disabled={totalGiftsCount === 0} className={cn(buttonClass, 'disabled:opacity-45')}>
                Clear gifts
              </button>
              <span id="bond-gift-fill-help" className="sr-only">
                {favoriteGifts.length === 0 ? 'No favorite gifts are listed for this Trekker.' : 'Adds favorites for the remaining EXP without clearing your picks.'}
              </span>
            </div>

            <section aria-labelledby="bond-plan" className="border-t border-border-subtle pt-2">
              <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                <h3 id="bond-plan" className="text-sm font-bold">Gift plan</h3>
                <p role="status" className="text-xs text-slate-600 tabular-nums">
                  {totalGiftsCount.toLocaleString()} {totalGiftsCount === 1 ? 'gift' : 'gifts'} · {daysNeeded.toLocaleString()} mail {daysNeeded === 1 ? 'day' : 'days'}
                </p>
              </div>
              {selectedGifts.length === 0 ? (
                <p className="mt-1 text-xs text-slate-600">Fill with Favorites or add gifts below.</p>
              ) : (
                <ul className="mt-1.5 space-y-1.5">
                  {selectedGifts.map((gift) => (
                    <li key={gift.id} className="flex min-w-0 items-center gap-2 rounded-lg border border-border-subtle bg-surface-subtle px-2 py-1">
                      <img src={gift.imageUrl} alt="" width={32} height={32} className="size-8 shrink-0 object-contain" />
                      <span className="min-w-0 flex-1 text-xs font-semibold leading-tight">{gift.name}</span>
                      <strong className="shrink-0 rounded-md border border-border bg-surface-elevated px-1.5 py-0.5 text-xs tabular-nums">×{giftCounts[gift.id].toLocaleString()}</strong>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </section>

          <section aria-labelledby="bond-gifts" className={panelClass}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
              <h2 id="bond-gifts" className="text-sm font-bold">Browse gifts</h2>
              <p className="text-xs text-slate-600">10 gifts per mail day</p>
            </div>
            <div role="group" aria-label="Filter gifts" className="my-2 flex flex-wrap gap-1.5">
              {FILTERS.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  aria-label={label}
                  aria-pressed={giftFilter === value}
                  onClick={() => setGiftFilter(value)}
                  className={cn(buttonClass, 'inline-flex min-h-8 items-center px-2',
                    value === 3 && 'bg-sky-100 dark:bg-sky-950',
                    giftFilter === value && 'border-sky-500/70 ring-1 ring-sky-500/35')}
                >
                  {typeof value === 'number' ? <RarityStars count={value} size="sm" /> : label}
                </button>
              ))}
            </div>
            {displayedGifts.length > 0 ? (
              <BondGiftGrid gifts={displayedGifts} characterId={selectedChar.id} counts={giftCounts} onCountChange={updateGiftCount} />
            ) : (
              <p className="rounded-lg border border-border-subtle bg-surface-subtle p-3 text-xs text-slate-600">No favorite gifts listed. Choose All to browse other gifts.</p>
            )}
          </section>
        </div>
      </div>
      {pickerOpen && (
        <TrekkerPickerModal
          isOpen={pickerOpen}
          selectedId={selectedCharId}
          subtitle="Choose the Trekker you’re planning gifts for."
          onClose={() => setPickerOpen(false)}
          onSelect={(id) => {
            if (id !== selectedCharId) setCurrentExp('');
            setSelectedCharId(id);
            setPickerOpen(false);
          }}
        />
      )}
    </div>
  );
}
