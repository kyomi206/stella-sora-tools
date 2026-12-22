'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, Disc, Search, X } from 'lucide-react';
import { MUSICAL_NOTES, getDiscOutfitIconUrl, getNoteIconUrl } from '@/data/notes';
import {
  getAllDiscTags,
  getAllDiscs,
  getDiscRequiredHarmonyNotes,
  getDiscSlug,
  getDiscSupportNotesAtPhase,
} from '@/lib/discs';
import '@/components/trekkers/catalog-card.css';
import { RarityStars } from '@/components/ui/rarity-stars';

import { DirectoryFilter as FilterDropdown, type DirectoryFilterOption as FilterOption } from '@/components/trekkers/directory-filter';

type DiscSortKey = 'rarity' | 'atk' | 'name';

export function DiscsClient() {
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<DiscSortKey>('rarity');
  const [selectedElements, setSelectedElements] = useState<string[]>([]);
  const [selectedRarities, setSelectedRarities] = useState<string[]>([]);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [selectedGivesNotes, setSelectedGivesNotes] = useState<string[]>([]);
  const [selectedNeedsNotes, setSelectedNeedsNotes] = useState<string[]>([]);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const dropdownContainerRef = useRef<HTMLDivElement>(null);

  const allDiscs = useMemo(() => getAllDiscs(), []);
  const allTags = useMemo(() => getAllDiscTags(), []);

  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      if (
        dropdownContainerRef.current &&
        !dropdownContainerRef.current.contains(e.target as Node)
      ) {
        setOpenDropdown(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenDropdown(null);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const filterConfigs = useMemo(() => {
    const noteOptions: FilterOption[] = MUSICAL_NOTES.map((n) => ({
      value: n.name,
      label: n.shortName,
      icon: getNoteIconUrl(n.id),
    }));

    return [
      {
        id: 'element',
        label: 'Element',
        selected: selectedElements,
        setter: setSelectedElements,
        options: [
          ...['Ignis', 'Aqua', 'Terra', 'Ventus', 'Lux', 'Umbra'].map((el) => ({
            value: el,
            label: el,
            icon: `/ss-element/${el}.webp`,
          })),
          { value: 'None', label: 'Neutral' },
        ],
      },
      {
        id: 'rarity',
        label: 'Rarity',
        selected: selectedRarities,
        setter: setSelectedRarities,
        options: [5, 4, 3].map((star) => ({
          value: String(star),
          label: `${star}-Star`,
          customContent: <RarityStars count={star} size="sm" />,
        })),
      },
      {
        id: 'tags',
        label: 'Tags',
        selected: selectedTags,
        setter: setSelectedTags,
        options: allTags.map((t) => ({ value: t, label: t })),
      },
      {
        id: 'givesNotes',
        label: 'Gives Support Note',
        selected: selectedGivesNotes,
        setter: setSelectedGivesNotes,
        options: noteOptions,
      },
      {
        id: 'needsNotes',
        label: 'Needs Harmony Note',
        selected: selectedNeedsNotes,
        setter: setSelectedNeedsNotes,
        options: noteOptions,
      },
    ];
  }, [
    allTags,
    selectedElements,
    selectedRarities,
    selectedTags,
    selectedGivesNotes,
    selectedNeedsNotes,
  ]);

  const toggleItem = (
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    value: string
  ) => {
    setter((prev) =>
      prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value]
    );
  };

  const filteredDiscs = useMemo(() => {
    const q = search.trim().toLowerCase();

    const filtered = allDiscs.filter((disc) => {
      if (q) {
        const haystack = [
          disc.name,
          disc.element === 'None' ? 'Neutral' : disc.element,
          ...(disc.tag || []),
          ...(disc.char || []),
          disc.mainSkill?.name || '',
          disc.mainSkill?.desc || '',
          disc.secondarySkill1?.name || '',
          disc.secondarySkill1?.desc || '',
          disc.secondarySkill2?.name || '',
          disc.secondarySkill2?.desc || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      if (selectedElements.length > 0 && !selectedElements.includes(disc.element)) {
        return false;
      }

      if (selectedRarities.length > 0 && !selectedRarities.includes(String(disc.star))) {
        return false;
      }

      if (
        selectedTags.length > 0 &&
        !selectedTags.some((tag) => (disc.tag || []).includes(tag))
      ) {
        return false;
      }

      if (selectedGivesNotes.length > 0) {
        const maxSupNotes = getDiscSupportNotesAtPhase(disc, 9);
        if (!selectedGivesNotes.some((n) => (maxSupNotes[n] || 0) > 0)) {
          return false;
        }
      }

      if (selectedNeedsNotes.length > 0) {
        const reqNotes = getDiscRequiredHarmonyNotes(disc);
        if (!selectedNeedsNotes.some((n) => reqNotes.includes(n as never))) {
          return false;
        }
      }

      return true;
    });

    const sorted = [...filtered];
    sorted.sort((a, b) => {
      if (sortBy === 'atk') {
        const atkDiff = Number(b.stats?.lv90?.ATK ?? 0) - Number(a.stats?.lv90?.ATK ?? 0);
        if (atkDiff !== 0) return atkDiff;
      } else if (sortBy === 'name') {
        return a.name.localeCompare(b.name);
      }

      if (b.star !== a.star) return b.star - a.star;
      const atkDiff = Number(b.stats?.lv90?.ATK ?? 0) - Number(a.stats?.lv90?.ATK ?? 0);
      if (atkDiff !== 0) return atkDiff;
      return a.name.localeCompare(b.name);
    });

    return sorted;
  }, [
    allDiscs,
    search,
    sortBy,
    selectedElements,
    selectedRarities,
    selectedTags,
    selectedGivesNotes,
    selectedNeedsNotes,
  ]);

  const hasActiveFilters =
    Boolean(search) ||
    selectedElements.length > 0 ||
    selectedRarities.length > 0 ||
    selectedTags.length > 0 ||
    selectedGivesNotes.length > 0 ||
    selectedNeedsNotes.length > 0;

  const handleClearFilters = () => {
    setSearch('');
    setSelectedElements([]);
    setSelectedRarities([]);
    setSelectedTags([]);
    setSelectedGivesNotes([]);
    setSelectedNeedsNotes([]);
    setOpenDropdown(null);
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-5 px-4 py-5 sm:gap-6 sm:py-8">
      <header className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h1 className="text-2xl font-bold leading-tight tracking-tight text-text sm:text-3xl">
          Runic Disc Encyclopedia
        </h1>
        <output aria-live="polite" className="text-sm font-medium text-text-muted tabular-nums">
          <strong className="text-text">{filteredDiscs.length}</strong>
          {filteredDiscs.length !== allDiscs.length && ` of ${allDiscs.length}`} discs
        </output>
      </header>

      {/* Filter, Search, and Sort Bar */}
      <div className="kit-panel relative z-20 flex flex-col gap-3 p-3 sm:p-4">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search
              className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-600 dark:text-white/70"
              aria-hidden="true"
            />
            <input
              type="text"
              placeholder="Name, skill, tag, or Trekker"
              aria-label="Search Runic Discs"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              suppressHydrationWarning
              className="kit-field w-full py-2.5 pl-10 pr-9 text-sm"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 dark:text-white/70 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label
              htmlFor="disc-sort-select"
              className="text-xs font-semibold text-text-muted"
            >
              Sort
            </label>
            <select
              id="disc-sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as DiscSortKey)}
              className="kit-field py-2.5 pr-2 pl-3 text-sm"
            >
              <option value="rarity">Rarity (5-Star to 3-Star)</option>
              <option value="atk">Max ATK (Lv.90)</option>
              <option value="name">Name (A–Z)</option>
            </select>
          </div>
        </div>

        <div ref={dropdownContainerRef} className="flex flex-wrap items-center gap-2 text-xs">
          {filterConfigs.map((cfg) => (
            <FilterDropdown
              key={cfg.id}
              label={cfg.label}
              options={cfg.options}
              selected={cfg.selected}
              isOpen={openDropdown === cfg.id}
              onOpenToggle={() =>
                setOpenDropdown((prev) => (prev === cfg.id ? null : cfg.id))
              }
              onToggle={(val) => toggleItem(cfg.setter, val)}
              onClear={() => cfg.setter([])}
            onClose={() => setOpenDropdown(null)}
            />
          ))}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="kit-action kit-action-quiet gap-1.5 px-3 text-xs"
            >
              <X className="size-3.5" aria-hidden="true" />
              <span>Clear Filters</span>
            </button>
          )}
        </div>
      </div>

      {/* Discs Grid or Empty State */}
      {filteredDiscs.length === 0 ? (
        <div className="kit-panel flex flex-col items-center justify-center gap-3 px-6 py-14 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-surface-subtle text-info">
            <Search className="size-6" aria-hidden="true" />
          </div>
          <h3 className="text-base font-semibold text-text">
            No Runic Discs Found
          </h3>
          <p className="max-w-sm text-sm text-text-muted">
            No Runic Discs match the current filters. Try adjusting or resetting your search criteria.
          </p>
          <button
            type="button"
            onClick={handleClearFilters}
            className="kit-action kit-action-primary mt-2 text-sm"
          >
            Clear all filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {filteredDiscs.map((disc, index) => {
            return (
              <Link
                key={disc.id}
                href={`/discs/${getDiscSlug(disc.name)}`}
                title={`View ${disc.name} details`}
                aria-label={`${disc.name}, ${disc.star}-Star ${disc.element === 'None' ? 'Neutral' : disc.element} Runic Disc`}
                className="group flex min-w-0 flex-col overflow-hidden rounded-2xl bg-surface-card text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
              >
                <div className="catalog-card-art" data-rarity={disc.star} data-art="disc">
                  {/* Top Dark Gradient Overlay */}
                  <div className="absolute inset-x-0 top-0 h-11 bg-gradient-to-b from-black/65 via-black/25 to-transparent pointer-events-none z-10" />

                  {/* Top-Left Element Badge */}
                  <div className="absolute top-1 left-1 z-20 pointer-events-none">
                    {disc.element !== 'None' ? (
                      <img
                        src={`/ss-element/${disc.element}.webp`}
                        alt={disc.element}
                        width={32}
                        height={32}
                        className="size-7 sm:size-8 object-contain drop-shadow-md"
                      />
                    ) : (
                      <span
                        title="Neutral"
                        className="flex size-7 items-center justify-center rounded-full bg-slate-900/75 border border-white/25 text-slate-200 shadow-sm"
                      >
                        <Disc className="size-4" aria-hidden="true" />
                      </span>
                    )}
                  </div>

                  {/* Full-Bleed Disc Artwork */}
                  <img
                    src={getDiscOutfitIconUrl(disc.id, 'full')}
                    alt=""
                    width={240}
                    height={265}
                    loading={index >= 8 ? 'lazy' : undefined}
                    decoding="async"
                    className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                  />

                  <div className="absolute bottom-2 left-2 z-20 pointer-events-none drop-shadow-sm">
                    <RarityStars count={disc.star} size="sm" />
                  </div>
                </div>
                <div className="flex flex-1 items-start justify-between gap-1.5 px-2.5 py-1.5">
                  <div className="min-w-0">
                    <span className="block text-[1rem] sm:text-[1.0625rem] font-bold leading-tight wrap-anywhere group-hover:underline group-hover:decoration-[var(--color-info)] group-hover:underline-offset-2">{disc.name}</span>
                    {sortBy === 'atk' && <span className="mt-0.5 block text-xs leading-snug text-text-muted">{disc.stats?.lv90?.ATK ?? 0} ATK</span>}
                  </div>
                  <ChevronRight className="mt-0.5 size-3.5 shrink-0 text-text-muted group-hover:text-info" aria-hidden="true" />
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
