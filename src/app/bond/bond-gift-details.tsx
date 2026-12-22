'use client';

import { useId, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Check, X } from 'lucide-react';
import charactersData from '@/data/characters.json';
import { getGiftAffinityMood, getGiftEffectiveExp, type GiftAffinityMood, type GiftItem } from '@/data/gifts';
import type { SSCharacter } from '@/types';
import { RarityStars } from '@/components/ui/rarity-stars';
import { useOverlayExit } from '@/lib/use-overlay-exit';
import { getTrekkerImageUrl } from '@/lib/wikitide';
import './bond-gift-details.css';

const characters = Object.values(charactersData as Record<string, SSCharacter>);
const groups = [
  { mood: 'loved', label: 'Loved by' },
  { mood: 'disliked', label: 'Disliked by' },
] as const;

export function BondGiftDetails({ gift, characterId, opener, panelId, onClose }: {
  gift: GiftItem;
  characterId: number;
  opener: HTMLButtonElement;
  panelId: string;
  onClose: (restoreFocus: boolean) => void;
}) {
  const id = useId();
  const panelRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  const closeWithFocusRef = useRef<() => void>(() => {});
  const { requestClose, isClosing } = useOverlayExit(() => onClose(true), true);
  useLayoutEffect(() => {
    onCloseRef.current = onClose;
    closeWithFocusRef.current = requestClose;
  }, [onClose, requestClose]);
  const sortedGroups: Record<GiftAffinityMood, SSCharacter[]> = { loved: [], neutral: [], disliked: [] };
  for (const trekker of characters) sortedGroups[getGiftAffinityMood(gift, trekker.id)].push(trekker);

  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const viewport = window.visualViewport;
    const update = (event?: Event) => {
      if (event?.target instanceof Node && panel.contains(event.target)) return;
      const anchor = opener.getBoundingClientRect();
      const x = viewport?.offsetLeft ?? 0;
      const y = viewport?.offsetTop ?? 0;
      const vw = viewport?.width ?? window.innerWidth;
      const vh = viewport?.height ?? window.innerHeight;
      if (!opener.isConnected || anchor.bottom <= y || anchor.top >= y + vh || anchor.right <= x || anchor.left >= x + vw) {
        onCloseRef.current(false);
        return;
      }
      const gutter = 8;
      const gap = 10;
      const right = x + vw - gutter;
      const bottom = y + vh - gutter;
      const width = Math.min(424, vw - 2 * gutter);
      const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max));
      const roomRight = right - anchor.right - gap;
      const roomLeft = anchor.left - x - gutter - gap;
      const tileBottom = opener.closest('article')?.getBoundingClientRect().bottom ?? anchor.bottom;
      const roomBelow = bottom - tileBottom - gap;
      const roomAbove = anchor.top - y - gutter - gap;
      const side = roomRight >= width ? 'right' : roomLeft >= width ? 'left' : roomAbove >= roomBelow ? 'above' : 'below';
      const sideBySide = side === 'right' || side === 'left';
      const maxHeight = Math.min(480, vh - 2 * gutter, sideBySide ? vh : Math.max(roomAbove, roomBelow));
      panel.style.width = width + 'px';
      panel.style.maxHeight = Math.max(0, maxHeight) + 'px';
      const height = panel.offsetHeight;
      const left = side === 'right' ? anchor.right + gap : side === 'left' ? anchor.left - width - gap
        : clamp(anchor.left + (anchor.width - width) / 2, x + gutter, right - width);
      const top = sideBySide ? clamp(anchor.top - 28, y + gutter, bottom - height)
        : side === 'above' ? anchor.top - height - gap : tileBottom + gap;
      panel.style.left = left + 'px';
      panel.style.top = clamp(top, y + gutter, bottom - height) + 'px';
      panel.dataset.side = side;
    };
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !panel.contains(event.target) && !opener.contains(event.target)) {
        onCloseRef.current(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      closeWithFocusRef.current();
    };

    update();
    closeRef.current?.focus({ preventScroll: true });
    const size = new ResizeObserver(() => update());
    size.observe(panel);
    window.addEventListener('scroll', update, true);
    window.addEventListener('resize', update);
    viewport?.addEventListener('scroll', update);
    viewport?.addEventListener('resize', update);
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      size.disconnect();
      window.removeEventListener('scroll', update, true);
      window.removeEventListener('resize', update);
      viewport?.removeEventListener('scroll', update);
      viewport?.removeEventListener('resize', update);
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [opener]);

  const wikiName = gift.itemId === 33082 ? 'Porcelain Cup' : gift.name;
  const wiki = 'https://stellasora.miraheze.org/wiki/' + encodeURIComponent(wikiName.replaceAll(' ', '_'));
  return createPortal(
    <section
      id={panelId}
      ref={panelRef}
      role="dialog"
      aria-labelledby={id}
      className={isClosing ? 'bond-gift-details modal-exit' : 'bond-gift-details'}
    >
      <header className="bond-gift-details-header">
        <img src={gift.imageUrl} alt="" width={44} height={44} />
        <div>
          <h2 id={id}>{gift.name}</h2>
          <RarityStars count={gift.rarity} size="sm" />
        </div>
        <button ref={closeRef} type="button" className="bond-gift-details-close" aria-label="Close gift details" onClick={requestClose}>
          <X size={18} aria-hidden="true" />
        </button>
      </header>
      <div className="bond-gift-details-body">
        <p>{gift.description}</p>
        <a className="bond-gift-details-source" href={wiki} target="_blank" rel="noreferrer">Gift wiki page ↗</a>
        {groups.map(({ mood, label }) => {
          const trekkers = sortedGroups[mood];
          if (!trekkers.length) return null;
          const exp = getGiftEffectiveExp(gift, trekkers[0].id);
          return (
            <section key={mood} aria-label={label} data-mood={mood}>
              <h3>{label} ({exp.toLocaleString()} EXP)</h3>
              <ul>
                {trekkers.map((trekker) => (
                  <li key={trekker.id} data-rarity={trekker.star} data-current={trekker.id === characterId || undefined} title={trekker.id === characterId ? trekker.name.EN + " (selected Trekker)" : trekker.name.EN}>
                    <img
                      src={`/trekker-heads/${trekker.id}.webp`}
                      alt={trekker.name.EN}
                      width={48}
                      height={48}
                      loading="lazy"
                      onError={(event) => {
                        const image = event.currentTarget;
                        if (image.dataset.fallback) return;
                        image.dataset.fallback = 'true';
                        image.src = getTrekkerImageUrl(trekker.id);
                      }}
                    />
                    {trekker.id === characterId && <span className="bond-current-mark"><Check size={11} aria-hidden="true" /><span className="sr-only">Selected Trekker</span></span>}
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
{sortedGroups.neutral.length > 0 && (
        <footer className="bond-gift-neutral">
          {sortedGroups.neutral.length === characters.length ? 'Liked by everyone' : 'Liked by everyone else'} ({gift.baseExp.toLocaleString()} EXP)
        </footer>
      )}
    </section>,
    document.body,
  );
}
