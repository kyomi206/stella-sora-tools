'use client';

import { useState, useMemo, useRef, useEffect } from 'react';
import charactersData from '@/data/characters.json';
import trekkerLoreData from '@/data/trekker-lore.json';
import { SSCharacter } from '@/types';
import { Search, ChevronRight, X } from 'lucide-react';
import Link from 'next/link';
import '@/components/trekkers/catalog-card.css';
import { getTrekkerImageUrl } from '@/lib/wikitide';
import { matchesTrekkerName } from '@/lib/trekker-search';
import { RarityStars } from '@/components/ui/rarity-stars';

import { DirectoryFilter as FilterDropdown, type DirectoryFilterOption as FilterOption } from '@/components/trekkers/directory-filter';

export function TrekkersClient() {
  const [search, setSearch] = useState('');
  const [selectedElements, setSelectedElements] = useState<string[]>([]);
  const [selectedStyles, setSelectedStyles] = useState<string[]>([]);
  const [selectedClasses, setSelectedClasses] = useState<string[]>([]);
  const [selectedRarities, setSelectedRarities] = useState<string[]>([]);
  const [selectedCombatTypes, setSelectedCombatTypes] = useState<string[]>([]);
  const [selectedFactions, setSelectedFactions] = useState<string[]>([]);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const dropdownContainerRef = useRef<HTMLDivElement>(null);

  const characters = charactersData as Record<string, SSCharacter>;
  const loreMap = trekkerLoreData as Record<string, { style?: string; faction?: string }>;

  const charList = useMemo(() => Object.values(characters), [characters]);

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

  const elementOptions: FilterOption[] = useMemo(
    () =>
      ['Ignis', 'Aqua', 'Terra', 'Ventus', 'Umbra', 'Lux'].map((el) => ({
        value: el,
        label: el,
        icon: `/ss-element/${el}.webp`,
      })),
    []
  );

  const styleOptions: FilterOption[] = useMemo(() => {
    const vals = new Set<string>();
    for (const c of charList) {
      const style = loreMap[String(c.id)]?.style;
      if (style) vals.add(style);
    }
    return [...vals].sort().map((s) => ({ value: s, label: s }));
  }, [charList, loreMap]);

  const classOptions: FilterOption[] = useMemo(
    () => ['Vanguard', 'Versatile', 'Support'].map((c) => ({ value: c, label: c })),
    []
  );

  const rarityOptions: FilterOption[] = useMemo(
    () => [
      { value: '5', label: '5-Star', customContent: <RarityStars count={5} /> },
      { value: '4', label: '4-Star', customContent: <RarityStars count={4} /> },
    ],
    []
  );

  const combatTypeOptions: FilterOption[] = useMemo(
    () =>
      ['Melee', 'Ranged'].map((t) => ({
        value: t,
        label: t,
        icon: `/ss-class/${t}.png`,
        darkIconInLightMode: true,
      })),
    []
  );

  const factionOptions: FilterOption[] = useMemo(() => {
    const vals = new Set<string>();
    for (const c of charList) {
      const faction = loreMap[String(c.id)]?.faction;
      if (faction) vals.add(faction);
    }
    return [...vals].sort().map((f) => ({ value: f, label: f }));
  }, [charList, loreMap]);

  const toggleItem = (setter: React.Dispatch<React.SetStateAction<string[]>>, value: string) => {
    setter((prev) => (prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value]));
  };

  const filteredCharacters = useMemo(() => {
    return charList.filter((char) => {
      const lore = loreMap[String(char.id)];
      const matchSearch = matchesTrekkerName(char.name, search);
      const matchElement =
        selectedElements.length === 0 || selectedElements.includes(char.element);
      const matchStyle =
        selectedStyles.length === 0 || (lore?.style ? selectedStyles.includes(lore.style) : false);
      const matchClass = selectedClasses.length === 0 || selectedClasses.includes(char.class);
      const matchRarity =
        selectedRarities.length === 0 || selectedRarities.includes(String(char.star));
      const matchCombatType =
        selectedCombatTypes.length === 0 || selectedCombatTypes.includes(char.attackType);
      const matchFaction =
        selectedFactions.length === 0 ||
        (lore?.faction ? selectedFactions.includes(lore.faction) : false);
      return (
        matchSearch &&
        matchElement &&
        matchStyle &&
        matchClass &&
        matchRarity &&
        matchCombatType &&
        matchFaction
      );
    });
  }, [
    charList,
    loreMap,
    search,
    selectedElements,
    selectedStyles,
    selectedClasses,
    selectedRarities,
    selectedCombatTypes,
    selectedFactions,
  ]);

  const hasActiveFilters =
    Boolean(search) ||
    selectedElements.length > 0 ||
    selectedStyles.length > 0 ||
    selectedClasses.length > 0 ||
    selectedRarities.length > 0 ||
    selectedCombatTypes.length > 0 ||
    selectedFactions.length > 0;

  const handleClearFilters = () => {
    setSearch('');
    setSelectedElements([]);
    setSelectedStyles([]);
    setSelectedClasses([]);
    setSelectedRarities([]);
    setSelectedCombatTypes([]);
    setSelectedFactions([]);
    setOpenDropdown(null);
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-5 px-4 py-5 sm:gap-6 sm:py-8">
      <header className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h1 className="text-2xl font-bold leading-tight tracking-tight text-text sm:text-3xl">
          Trekker Encyclopedia
        </h1>
        <output aria-live="polite" className="text-sm font-medium text-text-muted tabular-nums">
          <strong className="text-text">{filteredCharacters.length}</strong>{filteredCharacters.length !== charList.length && ` of ${charList.length}`} Trekkers
        </output>
      </header>

      {/* Filter and Search Bar */}
      <div className="kit-panel relative z-20 flex flex-col gap-3 p-3 sm:p-4">
        <div className="relative">
          <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" aria-hidden="true" />
          <input
            type="text"
            placeholder="Search Trekkers by name…"
            aria-label="Search Trekkers by name"
            aria-describedby="trekker-search-languages"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            suppressHydrationWarning
            className="kit-field w-full py-2.5 pl-10 pr-9 text-sm"
          />
          <span id="trekker-search-languages" className="sr-only">Search in English, Japanese, or Chinese.</span>
        </div>

        <div ref={dropdownContainerRef} className="flex flex-wrap items-center gap-2 text-xs">
          <FilterDropdown
            label="Elements"
            options={elementOptions}
            selected={selectedElements}
            isOpen={openDropdown === 'elements'}
            onOpenToggle={() => setOpenDropdown((prev) => (prev === 'elements' ? null : 'elements'))}
            onToggle={(v) => toggleItem(setSelectedElements, v)}
            onClear={() => setSelectedElements([])}
            onClose={() => setOpenDropdown(null)}
          />
          <FilterDropdown
            label="Style"
            options={styleOptions}
            selected={selectedStyles}
            isOpen={openDropdown === 'style'}
            onOpenToggle={() => setOpenDropdown((prev) => (prev === 'style' ? null : 'style'))}
            onToggle={(v) => toggleItem(setSelectedStyles, v)}
            onClear={() => setSelectedStyles([])}
            onClose={() => setOpenDropdown(null)}
          />
          <FilterDropdown
            label="Class"
            options={classOptions}
            selected={selectedClasses}
            isOpen={openDropdown === 'class'}
            onOpenToggle={() => setOpenDropdown((prev) => (prev === 'class' ? null : 'class'))}
            onToggle={(v) => toggleItem(setSelectedClasses, v)}
            onClear={() => setSelectedClasses([])}
            onClose={() => setOpenDropdown(null)}
          />
          <FilterDropdown
            label="Rarity"
            options={rarityOptions}
            selected={selectedRarities}
            isOpen={openDropdown === 'rarity'}
            onOpenToggle={() => setOpenDropdown((prev) => (prev === 'rarity' ? null : 'rarity'))}
            onToggle={(v) => toggleItem(setSelectedRarities, v)}
            onClear={() => setSelectedRarities([])}
            onClose={() => setOpenDropdown(null)}
          />
          <FilterDropdown
            label="Combat Type"
            options={combatTypeOptions}
            selected={selectedCombatTypes}
            isOpen={openDropdown === 'combatType'}
            onOpenToggle={() => setOpenDropdown((prev) => (prev === 'combatType' ? null : 'combatType'))}
            onToggle={(v) => toggleItem(setSelectedCombatTypes, v)}
            onClear={() => setSelectedCombatTypes([])}
            onClose={() => setOpenDropdown(null)}
          />
          <FilterDropdown
            label="Faction"
            options={factionOptions}
            selected={selectedFactions}
            isOpen={openDropdown === 'faction'}
            onOpenToggle={() => setOpenDropdown((prev) => (prev === 'faction' ? null : 'faction'))}
            onToggle={(v) => toggleItem(setSelectedFactions, v)}
            onClear={() => setSelectedFactions([])}
            onClose={() => setOpenDropdown(null)}
          />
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

      {/* Trekkers Grid or Empty State */}
      {filteredCharacters.length === 0 ? (
        <div className="kit-panel flex flex-col items-center justify-center gap-3 px-6 py-14 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-surface-subtle text-info">
            <Search className="size-6" aria-hidden="true" />
          </div>
          <h3 className="text-base font-semibold text-text">No Trekkers Found</h3>
          <p className="max-w-sm text-sm text-text-muted">
            No Trekkers match the current filters. Try resetting or adjusting your search criteria.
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
          {filteredCharacters.map((char, index) => {
            return (
              <Link
                key={char.id}
                href={`/trekkers/${encodeURIComponent(char.name.EN)}`}
                title={`View ${char.name.EN} details`}
                aria-label={`${char.name.EN}, ${char.star}-Star ${char.element} ${char.class}, ${char.attackType}`}
                className="group flex min-w-0 flex-col overflow-hidden rounded-2xl bg-surface-card text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
              >
                <div className="catalog-card-art" data-rarity={char.star || 4} data-art="trekker">
                  {/* Top Dark Gradient Overlay */}
                  <div className="absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-black/60 via-black/20 to-transparent pointer-events-none z-10" />

                  {/* Top-Left Element Badge */}
                  <div className="absolute top-0.5 left-0.5 z-20 pointer-events-none">
                    <img
                      src={`/ss-element/${char.element}.webp`}
                      alt={char.element}
                      width={34}
                      height={34}
                      className="size-8 sm:size-8.5 object-contain drop-shadow-md"
                    />
                  </div>

                  {/* Role and attack type stay on the art, not repeated under the name. */}
                  <div className="absolute top-0 right-0 z-20 flex items-stretch h-5.5 shadow-sm pointer-events-none">
                    <div
                      className="catalog-card-role"
                      data-role={char.class}
                    >
                      {char.class}
                    </div>
                    <div className="bg-[#0f172a] px-1.5 flex items-center justify-center border-l border-white/20">
                      <img
                        src={`/ss-class/${char.attackType}.png`}
                        alt={char.attackType}
                        width={14}
                        height={14}
                        className="size-3.5 object-contain filter brightness-0 invert drop-shadow-[0_1px_1px_rgba(0,0,0,0.6)]"
                      />
                    </div>
                  </div>

                  {/* Character Bust Artwork */}
                  <img
                    src={getTrekkerImageUrl(char.id)}
                    alt=""
                    width={304}
                    height={404}
                    loading={index >= 8 ? 'lazy' : undefined}
                    decoding="async"
                    className="catalog-card-portrait"
                  />

                  <div className="absolute bottom-2 left-2 z-20 pointer-events-none drop-shadow-sm">
                    <RarityStars count={char.star || 4} size="sm" />
                  </div>
                </div>
                <div className="flex flex-1 items-start justify-between gap-1.5 px-2.5 py-1.5">
                  <div className="min-w-0">
                    <span className="block text-[1rem] sm:text-[1.0625rem] font-bold leading-tight wrap-anywhere group-hover:underline group-hover:decoration-[var(--color-info)] group-hover:underline-offset-2">{char.name.EN}</span>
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
