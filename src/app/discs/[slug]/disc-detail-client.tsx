'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Disc,
  ExternalLink,
} from 'lucide-react';
import {
  NOTE_BY_NAME,
  getDiscOutfitIconUrl,
  getDiscSkillIconUrl,
  getNoteIconUrl,
} from '@/data/notes';
import {
  getDiscStatSummary,
  getDiscSupportNotesAtPhase,
} from '@/lib/disc-utils';
import { getTrekkerImageUrl } from '@/lib/wikitide';
import { DiscSkillText } from '@/components/builder/disc-detail-card';
import { RarityStars } from '@/components/ui/rarity-stars';
import { cn } from '@/lib/utils';
import type { ElementType, NoteName, SSDisc, SSDiscSecondarySkill } from '@/types';

const INK = 'text-text';
const BODY = 'text-text';
const PLATE = 'kit-well';

function DiscSectionBanner({ label }: { label: string }) {
  return (
    <h2 className="mb-2.5 text-lg font-bold leading-snug tracking-tight text-text">{label}</h2>
  );
}

function DiscTierPager({
  value,
  max,
  displayText,
  label,
  onChange,
}: {
  value: number;
  max: number;
  displayText: string;
  label: string;
  onChange: (next: number) => void;
}) {
  return (
    <div className="flex shrink-0 items-center gap-0.5 rounded-full bg-surface-card p-0.5">
      <button
        type="button"
        aria-label={`${label}: previous`}
        disabled={value <= 1}
        onClick={() => onChange(Math.max(1, value - 1))}
        className="flex size-8 items-center justify-center rounded-full text-info transition-colors hover:bg-surface-hover disabled:cursor-default disabled:opacity-40 cursor-pointer"
      >
        <ChevronLeft className="size-3.5" aria-hidden="true" />
      </button>
      <span className={cn('min-w-8 px-1 text-center text-xs font-bold tabular-nums', INK)}>
        {displayText}
      </span>
      <button
        type="button"
        aria-label={`${label}: next`}
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}
        className="flex size-8 items-center justify-center rounded-full text-info transition-colors hover:bg-surface-hover disabled:cursor-default disabled:opacity-30 cursor-pointer"
      >
        <ChevronRight className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}

function DiscSkillPlateHeader({
  icon,
  name,
  children,
}: {
  icon: string;
  name: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="disc-icon-tile flex size-9 shrink-0 items-center justify-center rounded-md">
        <img
          src={icon}
          alt=""
          loading="lazy"
          decoding="async"
          className="size-7 object-contain"
        />
      </span>
      <span className={cn('min-w-0 flex-1 text-base font-bold leading-tight', INK)}>
        {name}
      </span>
      {children}
    </div>
  );
}

function HarmonySkillBlock({
  skill,
  label,
  discElement,
}: {
  skill: SSDiscSecondarySkill;
  label: string;
  discElement: ElementType | 'None';
}) {
  const maxTier = Math.max(1, Math.min(5, skill.requirements?.length || 5));
  const [tier, setTier] = useState(1);
  const requirement = skill.requirements?.[tier - 1] || {};
  const reqRows = Object.entries(requirement);

  return (
    <div className={cn(PLATE, 'space-y-3 p-4')}>
      <DiscSkillPlateHeader icon={getDiscSkillIconUrl(skill.icon)} name={skill.name}>
        <DiscTierPager
          value={tier}
          max={maxTier}
          displayText={`Lv.${tier}`}
          label={`${label} tier`}
          onChange={setTier}
        />
      </DiscSkillPlateHeader>

      <p className={cn('max-w-prose whitespace-pre-line text-sm leading-relaxed', BODY)}>
        <DiscSkillText
          desc={skill.desc}
          params={skill.params}
          level={tier}
          discElement={discElement}
        />
      </p>

      {reqRows.length > 0 && (
        <div className="pt-0.5 space-y-1">
          <div className={cn('text-xs font-bold', INK)}>Activation Requirements:</div>
          <div className="space-y-1">
            {reqRows.map(([noteName, need]) => {
              const meta = NOTE_BY_NAME[noteName as NoteName];
              return (
                <div
                  key={noteName}
                  className="flex items-center gap-2 rounded-md bg-surface-card px-2.5 py-1.5"
                >
                  {meta && (
                    <img
                      src={getNoteIconUrl(meta.id)}
                      alt=""
                      className="size-5 shrink-0 object-contain"
                    />
                  )}
                  <span className="min-w-0 flex-1 truncate text-xs font-semibold text-text">
                    {meta?.name || noteName}
                  </span>
                  <span className={cn('shrink-0 text-xs font-bold tabular-nums', INK)}>
                    ≥{need}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export interface DiscNavItem {
  name: string;
  slug: string;
}

export interface ExclusiveBannerSummary {
  trekkerId: number;
  trekkerName: string;
  bannerName: string;
  bannerKind: 'Limited' | 'Rate-Up';
}

interface DiscDetailClientProps {
  disc: SSDisc;
  prevDisc: DiscNavItem;
  nextDisc: DiscNavItem;
  exclusiveBanner: ExclusiveBannerSummary | null;
}

export default function DiscDetailClient({
  disc,
  prevDisc,
  nextDisc,
  exclusiveBanner,
}: DiscDetailClientProps) {
  const [discLevel, setDiscLevel] = useState<number>(90);
  const [crescendo, setCrescendo] = useState(1);
  const [supportPhase, setSupportPhase] = useState(9);

  useEffect(() => {
    setDiscLevel(90);
    setCrescendo(1);
    setSupportPhase(9);
  }, [disc.id]);

  const isFiveStar = disc.star >= 5;
  const isFourStar = disc.star === 4;
  const elementLabel = disc.element === 'None' ? 'Neutral' : disc.element;
  const fullArtUrl = getDiscOutfitIconUrl(disc.id, 'full');
  const statSummary = getDiscStatSummary(disc, discLevel, crescendo);
  const supportNotes = getDiscSupportNotesAtPhase(disc, supportPhase);
  const supportNoteEntries = Object.entries(supportNotes);
  const maxPhase = Math.max(1, disc.supportNote?.length || 9);
  const hasHarmony = Boolean(disc.secondarySkill1 || disc.secondarySkill2);

  return (
    <div className="mx-auto w-full max-w-6xl min-w-0 space-y-5 px-4 py-5 sm:space-y-6 sm:px-6 sm:py-8">
      {/* Top Breadcrumb / Prev-Next Bar */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <Link
          href="/discs"
          className="kit-action kit-action-quiet min-w-0 gap-1 text-xs"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          <span>Back to Runic Discs</span>
        </Link>

        <div className="flex min-w-0 max-w-full flex-wrap items-center gap-1">
          <Link
            href={`/discs/${prevDisc.slug}`} aria-label={`Previous disc: ${prevDisc.name}`}
            className="kit-action kit-action-quiet min-w-0 gap-1 text-xs"
          >
            <ChevronLeft className="size-3.5" aria-hidden="true" />
            <span className="max-w-[140px] truncate">{prevDisc.name}</span>
          </Link>
          <Link
            href={`/discs/${nextDisc.slug}`} aria-label={`Next disc: ${nextDisc.name}`}
            className="kit-action kit-action-quiet min-w-0 gap-1 text-xs"
          >
            <span className="max-w-[140px] truncate">{nextDisc.name}</span>
            <ChevronRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Two-column reference: artwork and metadata stay together. */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Sticky Left Column: Full Disc Cover Art + Tags & Exclusive Featured Trekker */}
        <aside className="min-w-0 space-y-4 lg:sticky lg:top-16 lg:col-span-4">
          <div
            className={cn(
              'relative overflow-hidden rounded-2xl bg-surface-subtle',
              isFiveStar
                ? 'border-2 border-violet-400/75'
                : isFourStar
                ? 'border-2 border-amber-400/50'
                : 'border-2 border-sky-400/45'
            )}
          >

            <img
              src={fullArtUrl}
              alt={disc.name}
              className="mx-auto block h-auto max-h-[42svh] w-full object-contain lg:max-h-none"
            />

            {/* Top-left Element Pill */}
            <div className="absolute top-3 left-3 z-20 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/75 text-xs font-bold text-white border border-white/15">
              {disc.element !== 'None' ? (
                <img
                  src={`/ss-element/${disc.element}.webp`}
                  alt={disc.element}
                  className="size-4 object-contain"
                />
              ) : (
                <Disc className="size-3.5 text-slate-200" aria-hidden="true" />
              )}
              <span>{elementLabel}</span>
            </div>

            {/* Bottom-left Rarity Pill */}
            <div className="absolute bottom-3.5 left-3 z-20 px-2.5 py-1 rounded-full bg-black/75 border border-white/15">
              <RarityStars count={disc.star} size="md" />
            </div>

            {/* Bottom-right Open Full Artwork */}
            <a
              href={fullArtUrl}
              target="_blank"
              rel="noopener noreferrer"
              title="Open full artwork in new tab"
              className="absolute bottom-3.5 right-3 z-20 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/75 hover:bg-black/90 text-xs font-semibold text-white border border-white/15 transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white"
            >
              <span>Full Art</span>
              <ExternalLink className="size-3" aria-hidden="true" />
            </a>
          </div>

          {/* Metadata Card: Tags & Exclusive Featured Trekker */}
          {((disc.tag && disc.tag.length > 0) || exclusiveBanner) && (
            <div className="kit-panel space-y-4 p-4">
              {disc.tag && disc.tag.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-text-muted">
                    Tags
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {disc.tag.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-lg bg-surface-subtle px-2.5 py-1 text-xs font-medium text-text"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {exclusiveBanner && (
                <div
                  className={cn(
                    'space-y-2',
                    disc.tag && disc.tag.length > 0 && 'pt-1'
                  )}
                >
                  <div className="text-xs font-semibold text-text-muted">
                    Featured trekker
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Link
                      href={`/trekkers/${encodeURIComponent(exclusiveBanner.trekkerName)}`}
                      className="kit-action kit-action-secondary gap-2 pl-1.5 pr-2.5 text-xs"
                    >
                      <img
                        src={getTrekkerImageUrl(exclusiveBanner.trekkerId)}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="size-6 rounded-lg object-cover object-top border border-border-subtle"
                      />
                      <span>{exclusiveBanner.trekkerName}</span>
                      <ArrowUpRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              )}
            </div>
          )}
        </aside>

        {/* Right Single-Scroll Column: Full In-Game .disc-card Aesthetic */}
        <div className="min-w-0 lg:col-span-8">
          <div className="disc-card kit-panel overflow-hidden text-text">
            {/* In-Game Disc Header */}
            <div className="space-y-3 px-4 pt-4 sm:px-6 sm:pt-6">
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
                <div className="flex min-w-0 flex-[1_1_13rem] items-center gap-3">
                  {disc.element !== 'None' && (
                    <img
                      src={`/ss-element/${disc.element}.webp`}
                      alt=""
                      className="size-8 shrink-0 object-contain"
                    />
                  )}

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <RarityStars count={disc.star} size="sm" />
                      <span className="text-xs font-semibold text-text-muted">
                        {elementLabel} Disc
                      </span>
                    </div>
                    <h1 className={cn('text-xl font-bold leading-tight tracking-tight wrap-anywhere sm:text-2xl', INK)}>
                      {disc.name}
                    </h1>
                  </div>
                </div>

                {/* Level Slider + Crest C1-C6 Stepper */}
                <div className="flex max-w-full flex-wrap items-center gap-2">
                  <div className="inline-flex min-w-0 items-center gap-2 rounded-lg bg-surface-subtle px-2 py-1.5">
                    <span className="whitespace-nowrap text-xs font-bold tabular-nums text-info">
                      Lv. {discLevel}
                    </span>
                    <input
                      type="range"
                      aria-label="Disc level"
                      min={1}
                      max={90}
                      step={1}
                      value={discLevel}
                      onChange={(e) => setDiscLevel(Number(e.target.value))}
                      className="w-[4.5rem] sm:w-24 h-1.5 bg-slate-200 dark:bg-slate-700/60 rounded-lg appearance-none cursor-pointer accent-teal-600 dark:accent-teal-400"
                    />
                  </div>

                  <div className="inline-flex items-center gap-1 rounded-lg bg-surface-subtle px-1.5 py-0.5">
                    <button
                      type="button"
                      aria-label="Decrease crescendo"
                      disabled={crescendo <= 1}
                      onClick={() => setCrescendo((c) => Math.max(1, c - 1))}
                      className="size-8 rounded-md text-xs font-bold text-text hover:bg-surface-hover disabled:opacity-35 cursor-pointer disabled:cursor-default"
                    >
                      −
                    </button>
                    <span className="px-1.5 text-xs font-bold tabular-nums text-info">
                      C{crescendo}
                    </span>
                    <button
                      type="button"
                      aria-label="Increase crescendo"
                      disabled={crescendo >= 6}
                      onClick={() => setCrescendo((c) => Math.min(6, c + 1))}
                      className="size-8 rounded-md text-xs font-bold text-text hover:bg-surface-hover disabled:opacity-35 cursor-pointer disabled:cursor-default"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              {/* Base Stat Strip */}
              <div className="grid grid-cols-1 gap-2 rounded-xl bg-surface-subtle p-2 sm:grid-cols-2">
                <div className="flex items-baseline gap-3 px-2 py-1.5">
                  <span className={cn('text-xs font-semibold text-text-muted')}>Base ATK</span>
                  <span className={cn('text-sm font-bold tabular-nums', INK)}>
                    {statSummary.totalAtk.toLocaleString('en-US')}
                    {statSummary.bonusAtk > 0 && (
                      <span className="text-xs font-semibold text-info">
                        {' '}
                        (+{statSummary.bonusAtk.toLocaleString('en-US')})
                      </span>
                    )}
                  </span>
                </div>
                <div className="flex items-baseline gap-3 px-2 py-1.5">
                  <span className={cn('text-xs font-semibold text-text-muted')}>
                    {statSummary.secondaryLabel}
                  </span>
                  <span className={cn('text-sm font-bold tabular-nums', INK)}>
                    {statSummary.secondaryValue}
                  </span>
                </div>
              </div>
            </div>

            {/* Single-Scroll Body */}
            <div className="space-y-6 px-4 py-5 sm:space-y-7 sm:px-6 sm:py-6">
              {/* 1. Melody Skill */}
              {disc.mainSkill && (
                <section>
                  <DiscSectionBanner label={`Melody Skill · C${crescendo}/6`} />
                  <div className={cn(PLATE, 'p-3 space-y-2')}>
                    <DiscSkillPlateHeader
                      icon={getDiscSkillIconUrl(disc.mainSkill.icon)}
                      name={disc.mainSkill.name}
                    >
                      <span
                        className="inline-flex shrink-0 items-center px-2 py-0.5 rounded-md bg-surface-card text-xs font-bold tabular-nums text-text"
                        title="Melody Skill Level"
                      >
                        C{crescendo}
                      </span>
                    </DiscSkillPlateHeader>
                    <p className={cn('max-w-prose whitespace-pre-line text-sm leading-relaxed', BODY)}>
                      <DiscSkillText
                        desc={disc.mainSkill.desc}
                        params={disc.mainSkill.params}
                        level={crescendo}
                        discElement={disc.element}
                      />
                    </p>
                  </div>
                </section>
              )}

              {/* 2. Harmony Skills */}
              <section>
                <DiscSectionBanner label="Harmony Skills" />
                {hasHarmony ? (
                  <div className="space-y-2.5">
                    {disc.secondarySkill1 && (
                      <HarmonySkillBlock
                        key={`${disc.id}-h1-${disc.secondarySkill1.id}`}
                        skill={disc.secondarySkill1}
                        label="Harmony Skill 1"
                        discElement={disc.element}
                      />
                    )}
                    {disc.secondarySkill2 && (
                      <HarmonySkillBlock
                        key={`${disc.id}-h2-${disc.secondarySkill2.id}`}
                        skill={disc.secondarySkill2}
                        label="Harmony Skill 2"
                        discElement={disc.element}
                      />
                    )}
                  </div>
                ) : (
                  <div className={cn(PLATE, 'p-3 text-xs text-text-muted')}>
                    3-Star Runic Discs only carry a Melody Skill and Support Notes. Equip them in Support slots to supply starting Musical Notes.
                  </div>
                )}
              </section>

              {/* 3. Starting Support Notes */}
              {supportNoteEntries.length > 0 && (
                <section>
                  <DiscSectionBanner label="Starting Support Notes" />
                  <div className={cn(PLATE, 'p-3 space-y-2.5')}>
                    <div className="flex items-center justify-between gap-2">
                      <span className={cn('text-xs font-semibold', BODY)}>
                        Notes granted when equipped as Support at Phase {supportPhase}
                      </span>
                      <DiscTierPager
                        value={supportPhase}
                        max={maxPhase}
                        displayText={`P${supportPhase}`}
                        label="Support Phase"
                        onChange={setSupportPhase}
                      />
                    </div>

                    <div className="space-y-1.5">
                      {supportNoteEntries.map(([noteName, count]) => {
                        const meta = NOTE_BY_NAME[noteName as NoteName];
                        return (
                          <div
                            key={noteName}
                            className="flex items-center gap-2.5 rounded-md bg-surface-card px-2.5 py-2"
                          >
                            {meta && (
                              <img
                                src={getNoteIconUrl(meta.id)}
                                alt=""
                                loading="lazy"
                                decoding="async"
                                className="size-5 shrink-0 object-contain"
                              />
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold text-text truncate">
                                {meta?.name || noteName}
                              </div>
                              {meta?.statLabel && (
                                <div className="text-xs text-text-muted">
                                  {meta.statLabel}
                                </div>
                              )}
                            </div>
                            <span className={cn('shrink-0 text-sm font-bold tabular-nums', INK)}>
                              +{count}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </section>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
