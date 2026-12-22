'use client';

import { useState, useMemo, useEffect, useCallback, useRef, memo } from 'react';
import charactersData from '@/data/characters.json';
import { SSCharacter, ElementType, ClassType, SlotType, TeamBuild } from '@/types';
import { X, Search } from 'lucide-react';
import { matchesTrekkerName } from '@/lib/trekker-search';
import { cn } from '@/lib/utils';
import { useOverlayExit } from '@/lib/use-overlay-exit';
import { getTrekkerImageUrl } from '@/lib/wikitide';
import { RarityStars } from '@/components/ui/rarity-stars';

interface TrekkerPickerModalProps {
  isOpen: boolean;
  slot?: SlotType;
  selectedId?: number;
  build?: TeamBuild;
  title?: React.ReactNode;
  subtitle?: string;
  characters?: Record<string, SSCharacter>;
  onClose: () => void;
  onSelect: (characterId: number) => void;
  onSwitchSlot?: (slot: SlotType) => void;
}

const ELEMENTS: ElementType[] = ['Ignis', 'Aqua', 'Terra', 'Ventus', 'Umbra', 'Lux'];
const CLASSES: ClassType[] = ['Vanguard', 'Versatile', 'Support'];

const SLOTS_META: Array<{ slot: SlotType; label: string }> = [
  { slot: 'vanguard', label: 'Vanguard' },
  { slot: 'versatile', label: 'Versatile' },
  { slot: 'support', label: 'Support' },
];

const ROLE_CONFIG: Record<string, { badgeBg: string }> = {
  Vanguard: { badgeBg: 'bg-[#f43f5e]' },
  Versatile: { badgeBg: 'bg-[#6366f1]' },
  Support: { badgeBg: 'bg-[#10b981]' },
};


const TrekkerTile = memo(function TrekkerTile({
  char,
  isAssignedElsewhere,
  isSelected,
  onPick,
}: {
  char: SSCharacter;
  isAssignedElsewhere: boolean;
  isSelected: boolean;
  onPick: (characterId: number) => void;
}) {
  const isFiveStar = (char.star || 4) >= 5;
  const roleMeta = ROLE_CONFIG[char.class] || {
    badgeBg: 'bg-slate-100 text-slate-700 border border-slate-300',
  };

  return (
    <div
      role="button"
      tabIndex={isAssignedElsewhere ? -1 : 0}
      aria-disabled={isAssignedElsewhere}
      aria-pressed={isSelected}
      onClick={() => {
        if (isAssignedElsewhere) return;
        onPick(char.id);
      }}
      onKeyDown={(e) => {
        if (isAssignedElsewhere) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onPick(char.id);
        }
      }}
      className={cn(
        'group relative w-full aspect-[3.4/4.4] rounded-xl overflow-hidden bg-surface-card border select-none transition-[border-color,transform,box-shadow]',
        isAssignedElsewhere
          ? 'opacity-35 grayscale cursor-not-allowed border-border-subtle'
          : 'cursor-pointer hover:scale-[1.02] hover:border-border-hover',
        !isAssignedElsewhere && isFiveStar
          ? 'border-2 border-purple-400/50 shadow-lg shadow-purple-500/10'
          : !isAssignedElsewhere
          ? 'border-2 border-border'
          : '',
        isSelected && 'ring-2 ring-amber-400 ring-offset-2 ring-offset-surface-card z-10'
      )}
    >
      {/* Top Accent Line for 5-star vs 4-star */}
      <div
        className={cn(
          'absolute inset-x-0 top-0 h-0.5 z-20',
          isFiveStar
            ? 'bg-gradient-to-r from-[#c084fc] via-[#818cf8] to-[#38bdf8]'
            : 'bg-[#fde047]'
        )}
      />

      {/* Top Dark Gradient Overlay */}
      <div className="absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-black/60 via-black/20 to-transparent pointer-events-none z-10" />

      {/* Top-Left Element Badge */}
      <div className="absolute top-0.5 left-0.5 z-20 pointer-events-none">
        <img
          src={`/ss-element/${char.element}.webp`}
          alt={char.element}
          className="size-8 sm:size-8.5 object-contain drop-shadow-md"
        />
      </div>

      {/* Top-Right Slanted Role Banner + Dark Navy Attack Type Box: High visibility */}
      <div className="absolute top-0 right-0 z-20 flex items-stretch h-5.5 shadow-sm pointer-events-none">
        <div
          className={cn(
            'flex items-center px-2 text-[10px] font-bold tracking-tight text-white',
            '[clip-path:polygon(7px_0%,100%_0%,100%_100%,0%_100%)] pl-2.5',
            roleMeta.badgeBg
          )}
        >
          {char.class}
        </div>
        <div className="bg-[#0f172a] px-1.5 flex items-center justify-center border-l border-white/20">
          <img
            src={`/ss-class/${char.attackType}.png`}
            alt={char.attackType}
            className="size-3.5 object-contain filter brightness-0 invert drop-shadow-[0_1px_1px_rgba(0,0,0,0.6)]"
          />
        </div>
      </div>

      {/* Character Bust Artwork */}
      <img
        src={getTrekkerImageUrl(char.id)}
        alt={char.name.EN}
        loading="lazy"
        decoding="async"
        className="absolute inset-0 w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-105 pointer-events-none"
      />

      {/* Bottom Dark Gradient Fade */}
      <div className="absolute inset-x-0 bottom-1.5 h-12 bg-gradient-to-t from-black/90 via-black/60 to-transparent pointer-events-none z-10" />

      {/* Character Name & Stars at Bottom */}
      <div className="absolute bottom-2 inset-x-1.5 z-20 flex items-center justify-between gap-1 pointer-events-none">
        <span className="font-bold text-xs sm:text-sm text-white tracking-tight drop-shadow truncate">
          {char.name.EN}
        </span>
        <RarityStars count={char.star || 4} size="sm" />
      </div>

      {/* Bottom Horizontal Bar: 5-Star Rainbow/Purple vs 4-Star Yellow/Gold */}
      <div
        className={cn(
          'absolute inset-x-0 bottom-0 h-1.5 z-20',
          isFiveStar
            ? 'bg-gradient-to-r from-[#c084fc] via-[#818cf8] to-[#38bdf8] border-t border-purple-200/50'
            : 'bg-gradient-to-r from-[#fde047] via-[#facc15] to-[#eab308] border-t border-yellow-200/50'
        )}
      />
    </div>
  );
});

export function TrekkerPickerModal({
  isOpen,
  slot,
  selectedId,
  build,
  title,
  subtitle,
  characters: externalCharacters,
  onClose: onCloseProp,
  onSelect,
  onSwitchSlot,
}: TrekkerPickerModalProps) {
  const { requestClose: onClose, isClosing } = useOverlayExit(onCloseProp, isOpen);
  const [search, setSearch] = useState('');
  const [selectedElement, setSelectedElement] = useState<ElementType | 'All'>('All');
  const [selectedClass, setSelectedClass] = useState<ClassType | 'All'>('All');

  const characters = (externalCharacters || charactersData) as Record<string, SSCharacter>;
  const charList = useMemo(() => Object.values(characters), [characters]);

  const dialogRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const opener = document.activeElement as HTMLElement | null;
    const seat = opener?.dataset.trekkerSeat;
    const dialog = dialogRef.current!;
    searchRef.current?.focus({ preventScroll: true });
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== 'Tab') return;
      const targets = Array.from(dialog.querySelectorAll<HTMLElement>(
        'button:enabled, input:enabled, [tabindex="0"]'
      )).filter((el) => el.getClientRects().length);
      const first = targets[0];
      const last = targets[targets.length - 1];
      if (!first) return;
      if (!dialog.contains(document.activeElement) ||
        document.activeElement === (e.shiftKey ? first : last)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      // Selecting an empty seat swaps its node for a filled card.
      const target = opener?.isConnected ? opener :
        seat ? document.querySelector<HTMLElement>(`[data-trekker-seat="${seat}"]`) : null;
      target?.focus({ preventScroll: true });
    };
  }, [isOpen, onClose]);

  // Compute character IDs assigned to other slots so users cannot pick the same trekker twice
  const otherAssignedIds = useMemo(() => {
    if (!build || !slot) return new Set<number>();
    const ids = new Set<number>();
    (Object.keys(build.slots) as SlotType[]).forEach((s) => {
      if (s !== slot && build.slots[s].characterId) {
        ids.add(build.slots[s].characterId!);
      }
    });
    return ids;
  }, [build, slot]);

  const handlePick = useCallback(
    (characterId: number) => {
      onSelect(characterId);
      onClose();
    },
    [onSelect, onClose]
  );

  const filteredCharacters = useMemo(() => {
    return charList.filter((char) => {
      const matchSearch = matchesTrekkerName(char.name, search);
      const matchElement = selectedElement === 'All' || char.element === selectedElement;
      const matchClass = selectedClass === 'All' || char.class === selectedClass;
      return matchSearch && matchElement && matchClass;
    });
  }, [charList, search, selectedElement, selectedClass]);

  if (!isOpen) return null;

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="trekker-picker-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/40 overlay-backdrop"
      onClick={onClose}
    >
      <div
        className={cn(
          'kit-float relative flex max-h-[88dvh] w-full max-w-4xl flex-col overflow-hidden overscroll-contain text-text modal-entrance [@media(max-height:600px)]:block [@media(max-height:600px)]:overflow-y-auto',
          isClosing && 'modal-exit'
        )}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header with Slot Tabs */}
        <div className="flex shrink-0 flex-col gap-3 p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 id="trekker-picker-modal-title" className="text-base sm:text-lg font-bold text-slate-900">
                {title ? (
                  title
                ) : slot ? (
                  <>
                    Select Trekker for <span className="capitalize text-amber-600">{slot}</span> Seat
                  </>
                ) : (
                  <>
                    Select <span className="text-amber-600">Trekker</span>
                  </>
                )}
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                {subtitle ||
                  (slot
                    ? 'Choose a companion to assign to your squad'
                    : 'Choose a companion to calculate ascension & skill upgrades')}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="kit-action kit-action-quiet size-9 shrink-0 p-0"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>

          {/* Seat switcher tabs */}
          {slot && onSwitchSlot && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-600 font-medium">Seat:</span>
              <div className="flex items-center gap-1.5">
                {SLOTS_META.map((s) => (
                  <button
                    key={s.slot}
                    type="button"
                    onClick={() => onSwitchSlot(s.slot)}
                    aria-pressed={slot === s.slot}
                    className="kit-choice min-h-8 px-2.5 py-1 text-xs"
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Filter bar */}
        <div className="flex shrink-0 flex-col gap-2.5 bg-surface-subtle px-4 py-3 sm:px-5">
          <div className="relative">
            <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-600" aria-hidden="true" />
            <input
              type="text"
              placeholder="Search by Trekker name…"
              ref={searchRef}
              aria-label="Search by Trekker name"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              suppressHydrationWarning
              className="kit-field w-full py-2 pl-9 pr-4 text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Elements Filter */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedElement('All')}
                aria-pressed={selectedElement === 'All'}
                className="kit-choice min-h-8 px-2 py-1 text-xs"
              >
                All Elements
              </button>
              {ELEMENTS.map((el) => (
                <button
                  key={el}
                  type="button"
                  onClick={() => setSelectedElement(el)}
                  aria-pressed={selectedElement === el}
                  className="kit-choice min-h-8 px-2 py-1 text-xs"
                >
                  <img
                    src={`/ss-element/${el}.webp`}
                    alt=""
                    className="size-3.5 object-contain"
                  />
                  <span>{el}</span>
                </button>
              ))}
            </div>

            {/* Classes Filter */}
            <div className="flex items-center gap-1">
              {CLASSES.map((cls) => (
                <button
                  key={cls}
                  type="button"
                  onClick={() => setSelectedClass(selectedClass === cls ? 'All' : cls)}
                  aria-pressed={selectedClass === cls}
                  className="kit-choice min-h-8 px-2 py-1 text-xs"
                >
                  {cls}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Trekkers Scrollable Viewport */}
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5 [@media(max-height:600px)]:overflow-visible">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5 auto-rows-max select-none">
            {filteredCharacters.length === 0 ? (
              <div className="col-span-full py-12 text-center text-slate-600 text-sm">
                No Trekkers match the current search or filters.
              </div>
            ) : (
              filteredCharacters.map((char) => (
                <TrekkerTile
                  key={char.id}
                  char={char}
                  isAssignedElsewhere={otherAssignedIds.has(char.id)}
                  isSelected={
                    selectedId !== undefined
                      ? selectedId === char.id
                      : slot && build
                      ? build.slots[slot]?.characterId === char.id
                      : false
                  }
                  onPick={handlePick}
                />
              ))

            )}
          </div>
        </div>
      </div>
    </div>
  );
}
