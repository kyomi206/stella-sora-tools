'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { getRoadmapAgendaKind } from '@/lib/roadmap/agenda';
import { getRoadmapPopupSchedule, getRoadmapPopupTime } from '@/lib/roadmap/popup';
import type { RoadmapItem } from '@/lib/roadmap/types';
import './roadmap-popup.css';

type Popup = { item: RoadmapItem; shop?: RoadmapItem; anchor: HTMLElement; x?: number };

export function RoadmapPopup({ popup, timezone, id, onEnter, onLeave, onHide }: {
  popup: Popup;
  timezone: 'local' | 'server';
  id: string;
  onEnter: () => void;
  onLeave: () => void;
  onHide: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: 0, top: 0, arrow: 0, below: false, ready: false });

  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const { anchor, x } = popup;
    const update = (event?: Event) => {
      if (event?.type === 'scroll' && event.target === anchor.closest('[data-roadmap-scrollport]')) {
        if (popup.x !== undefined) { onHide(); return; }
      }
      if (!anchor.isConnected) { onHide(); return; }
      const anchorRect = anchor.getBoundingClientRect();
      const scrollRect = anchor.closest('[data-roadmap-scrollport]')?.getBoundingClientRect();
      const start = Math.max(anchorRect.left, scrollRect?.left ?? 0, 0);
      const end = Math.min(anchorRect.right, scrollRect?.right ?? innerWidth, innerWidth);
      if (end <= start || anchorRect.bottom <= 0 || anchorRect.top >= innerHeight) { onHide(); return; }
      const point = Math.max(start, Math.min(end, x ?? (start + end) / 2));
      const { width, height } = node.getBoundingClientRect();
      const gutter = 8;
      const left = Math.max(gutter, Math.min(point - width / 2, innerWidth - width - gutter));
      const below = anchorRect.top < height + gutter + 5;
      const top = Math.max(gutter, Math.min(below ? anchorRect.bottom + 5 : anchorRect.top - height - 5, innerHeight - height - gutter));
      setPos({ left, top, below, arrow: Math.max(12, Math.min(point - left, width - 12)), ready: true });
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [popup, timezone, onHide]);

  useLayoutEffect(() => {
    const anchor = popup.anchor;
    const previous = anchor.getAttribute('aria-describedby');
    anchor.setAttribute('aria-describedby', [previous, id].filter(Boolean).join(' '));
    return () => {
      if (previous) anchor.setAttribute('aria-describedby', previous);
      else anchor.removeAttribute('aria-describedby');
    };
  }, [popup.anchor, id]);

  return createPortal(
    <div
      ref={ref}
      id={id}
      role="tooltip"
      className="roadmap-popup kit-float"
      data-below={pos.below || undefined}
      style={{ left: pos.left, top: pos.top, visibility: pos.ready ? 'visible' : 'hidden' }}
      onPointerEnter={onEnter}
      onPointerLeave={onLeave}
    >
      <span className="roadmap-popup-arrow" style={{ left: pos.arrow }} />
      <span className="roadmap-popup-kind">{popup.item.badge && popup.item.badge !== 'New' ? popup.item.badge : getRoadmapAgendaKind(popup.item)}</span>
      <strong>{popup.item.title}</strong>
      <span>{getRoadmapPopupSchedule(popup.item, timezone)}</span>
      {popup.shop && <span className="roadmap-popup-shop">Shop closes {getRoadmapPopupTime(popup.shop.endDate, timezone)}</span>}
    </div>,
    document.body,
  );
}
