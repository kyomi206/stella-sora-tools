'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { RarityStars } from '@/components/ui/rarity-stars';
import { getGiftAffinityMood, getGiftEffectiveExp, type GiftItem } from '@/data/gifts';
import { BondGiftDetails } from './bond-gift-details';
import './bond-gift-grid.css';

type GiftPopup = {
  id: string;
  anchor: HTMLButtonElement;
  mode: 'hover' | 'focus';
};

type Props = {
  gifts: GiftItem[];
  characterId: number;
  counts: Record<string, number>;
  onCountChange: (id: string, count: number) => void;
};

const moodLabel = { loved: 'Loved', neutral: 'Neutral', disliked: 'Disliked' };

export function BondGiftGrid({ gifts, characterId, counts, onCountChange }: Props) {
  const prefix = useId();
  const popupId = prefix + '-gift-popup';
  const detailsId = prefix + '-gift-details';
  const [details, setDetails] = useState<{ gift: GiftItem; opener: HTMLButtonElement } | null>(null);
  const skipRestoredFocus = useRef<HTMLButtonElement | null>(null);
  const [popup, setPopup] = useState<GiftPopup | null>(null);
  const [position, setPosition] = useState<{ left: number; top: number; arrow: number; below: boolean } | null>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const closeTimeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const activeGift = gifts.find((gift) => gift.id === popup?.id);

  function cancelClose() { clearTimeout(closeTimeout.current); }

  function queueClose(anchor: HTMLButtonElement) {
    cancelClose();
    closeTimeout.current = setTimeout(() => {
      setPopup((current) => current?.mode === 'hover' && current.anchor === anchor ? null : current);
    }, 140);
  }

  useEffect(() => () => clearTimeout(closeTimeout.current), []);

  useLayoutEffect(() => {
    const node = popupRef.current;
    if (!popup || !node || !activeGift) return;
    const { anchor } = popup;
    const update = () => {
      const rect = anchor.getBoundingClientRect();
      const view = window.visualViewport;
      const viewLeft = view?.offsetLeft ?? 0;
      const viewTop = view?.offsetTop ?? 0;
      const viewRight = viewLeft + (view?.width ?? window.innerWidth);
      const viewBottom = viewTop + (view?.height ?? window.innerHeight);
      if (!anchor.isConnected || rect.bottom <= viewTop || rect.top >= viewBottom || rect.right <= viewLeft || rect.left >= viewRight) {
        setPopup(null);
        return;
      }
      const middle = (Math.max(rect.left, viewLeft) + Math.min(rect.right, viewRight)) / 2;
      const { offsetWidth: width, offsetHeight: height } = node;
      const gutter = 8;
      const left = Math.max(viewLeft + gutter, Math.min(middle - width / 2, viewRight - width - gutter));
      const below = rect.top - height - gutter * 2 < viewTop;
      const tileBottom = anchor.closest('article')?.getBoundingClientRect().bottom ?? rect.bottom;
      const top = Math.max(viewTop + gutter, Math.min(below ? tileBottom + 6 : rect.top - height - 6, viewBottom - height - gutter));
      setPosition({ left, top, below, arrow: Math.max(12, Math.min(middle - left, width - 12)) });
    };
    const outside = (event: Event) => {
      if (event.target instanceof Node && !anchor.contains(event.target) && !node.contains(event.target)) {
        setPopup((current) => current?.anchor === anchor ? null : current);
      }
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setPopup(null);
      }
    };
    update();
    window.addEventListener('scroll', update, true);
    window.addEventListener('resize', update);
    window.visualViewport?.addEventListener('scroll', update);
    window.visualViewport?.addEventListener('resize', update);
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', escape);
    return () => {
      window.removeEventListener('scroll', update, true);
      window.removeEventListener('resize', update);
      window.visualViewport?.removeEventListener('scroll', update);
      window.visualViewport?.removeEventListener('resize', update);
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [popup, activeGift, characterId]);

  const describe = (gift: GiftItem) => {
    const mood = getGiftAffinityMood(gift, characterId);
    return moodLabel[mood] + ' · +' + getGiftEffectiveExp(gift, characterId).toLocaleString() + ' EXP';
  };

  return (
    <>
      <div className="bond-gift-grid-wrap">
        <div className="bond-gift-grid">
          {gifts.map((gift) => {
            const count = counts[gift.id] ?? 0;
            const isOpen = popup?.id === gift.id && !!activeGift;
            const descriptionId = prefix + '-' + gift.id;
            return (
              <article className="bond-gift-tile" key={gift.id} data-selected={count > 0 || undefined}>
                <button
                  type="button"
                  className="bond-gift-image"
                  data-rarity={gift.rarity}
                  aria-label={'Details for ' + gift.name}
                  aria-haspopup="dialog"
                  aria-expanded={details?.gift.id === gift.id}
                  aria-controls={details?.gift.id === gift.id ? detailsId : undefined}
                  aria-describedby={isOpen ? popupId : descriptionId}
                  onPointerEnter={(event) => {
                    if (details || (event.pointerType !== 'mouse' && event.pointerType !== 'pen')) return;
                    cancelClose();
                    const anchor = event.currentTarget;
                    setPopup((current) => current?.anchor === anchor ? current : { id: gift.id, anchor, mode: 'hover' });
                  }}
                  onPointerLeave={(event) => queueClose(event.currentTarget)}
                  onFocus={(event) => {
                    if (skipRestoredFocus.current === event.currentTarget) {
                      skipRestoredFocus.current = null;
                      return;
                    }
                    if (details || !event.currentTarget.matches(':focus-visible')) return;
                    cancelClose();
                    setPopup({ id: gift.id, anchor: event.currentTarget, mode: 'focus' });
                  }}
                  onBlur={(event) => {
                    const anchor = event.currentTarget;
                    setPopup((current) => current?.anchor === anchor && current.mode === 'focus' ? null : current);
                  }}
                  onClick={(event) => {
                    cancelClose();
                    const anchor = event.currentTarget;
                    setPopup(null);
                    setDetails(details?.opener === anchor ? null : { gift, opener: anchor });
                  }}
                >
                  <img className="bond-gift-art" src={gift.imageUrl} alt="" width={64} height={64} loading="lazy" draggable={false} />
                  <RarityStars count={gift.rarity} size="sm" className="bond-gift-stars" />
                </button>
                <span id={descriptionId} className="sr-only">{gift.rarity}-star gift. {describe(gift)}</span>
                <div className="bond-gift-quantity">
                  <button type="button" aria-label={'Decrease ' + gift.name} disabled={count <= 0} onClick={() => onCountChange(gift.id, count - 1)}>−</button>
                  <input type="number" min={0} step={1} inputMode="numeric" aria-label={gift.name + ' count'} value={count} onChange={(event) => {
                    const value = event.currentTarget.valueAsNumber;
                    onCountChange(gift.id, Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0);
                  }} />
                  <button type="button" aria-label={'Increase ' + gift.name} onClick={() => onCountChange(gift.id, count + 1)}>+</button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
      {details && (
        <BondGiftDetails key={details.gift.id} gift={details.gift} characterId={characterId} opener={details.opener} panelId={detailsId} onClose={(restoreFocus) => {
          if (restoreFocus && details.opener.isConnected) {
            skipRestoredFocus.current = details.opener;
            details.opener.focus({ preventScroll: true });
          }
          setDetails((current) => current?.opener === details.opener ? null : current);
        }} />
      )}
      {popup && activeGift && createPortal(
        <div
          className="bond-gift-popup"
          ref={popupRef}
          id={popupId}
          role="tooltip"
          data-below={position?.below || undefined}
          style={position ? ({ left: position.left, top: position.top, '--bond-arrow': position.arrow + 'px' } as CSSProperties) : { visibility: 'hidden' }}
          onPointerEnter={cancelClose}
          onPointerLeave={() => queueClose(popup.anchor)}
        >
          <span className="bond-gift-popup-arrow" aria-hidden="true" style={{ left: position?.arrow }} />
          <strong>{activeGift.name}</strong>
          <span data-mood={getGiftAffinityMood(activeGift, characterId)}>{describe(activeGift)}</span>
        </div>,
        document.body,
      )}
    </>
  );
}
