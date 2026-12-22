'use client';

import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { ChevronDown, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface DirectoryFilterOption {
  value: string;
  label: string;
  icon?: string;
  darkIconInLightMode?: boolean;
  customContent?: ReactNode;
}

interface Props {
  label: string;
  options: DirectoryFilterOption[];
  selected: string[];
  isOpen: boolean;
  onOpenToggle: () => void;
  onClose: () => void;
  onToggle: (value: string) => void;
  onClear: () => void;
}

// A group of native checkboxes: Tab, Space and touch work without emulating a listbox.
export function DirectoryFilter({ label, options, selected, isOpen, onOpenToggle, onClose, onToggle, onClear }: Props) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!isOpen) return;
    const position = () => {
      if (!panel.current || !trigger.current) return;
      const anchor = trigger.current.getBoundingClientRect();
      const width = panel.current.offsetWidth;
      const gutter = 12;
      // Absolute coordinates keep the menu attached while its right edge stays on-screen.
      panel.current.style.left = Math.max(gutter - anchor.left, Math.min(0, document.documentElement.clientWidth - gutter - anchor.left - width)) + 'px';
    };
    position();
    window.addEventListener('resize', position);
    return () => window.removeEventListener('resize', position);
  }, [isOpen]);
  return (
    <div className="relative min-w-0 max-w-full"
      onBlur={e => { if (isOpen && !e.currentTarget.contains(e.relatedTarget)) onClose(); }}
      onKeyDown={e => {
        if (isOpen && e.key === 'Escape') {
          e.stopPropagation();
          e.preventDefault();
          onClose();
          trigger.current?.focus();
        }
      }}>
      <button ref={trigger} type="button" onClick={onOpenToggle} aria-expanded={isOpen}
        aria-controls={isOpen ? id : undefined} data-selected={selected.length > 0}
        className="kit-choice inline-flex max-w-full items-center gap-1.5 px-3 py-2 text-xs">
        <span className="truncate">{label}{selected.length === 1 ? ': ' + (options.find(o => o.value === selected[0])?.label ?? selected[0]) : selected.length > 1 ? ' (' + selected.length + ')' : ''}</span>
        <ChevronDown aria-hidden="true" className={cn('size-3.5 shrink-0', isOpen && 'rotate-180')} />
      </button>
      {isOpen && (
        <div ref={panel} id={id} role="group" aria-label={label}
          className="kit-float absolute left-0 top-full z-40 mt-1.5 w-52 max-w-[calc(100vw-24px)] p-1.5">
          <div className="max-h-[min(15rem,40dvh)] overflow-y-auto overscroll-contain">
            {options.map(opt => {
              const checked = selected.includes(opt.value);
              return (
                <label key={opt.value} className={cn('relative flex min-h-9 cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm hover:bg-surface-subtle focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-[var(--color-focus)]', checked && 'bg-info-soft text-info font-semibold')}>
                  <input type="checkbox" className="size-4 shrink-0 cursor-pointer accent-[var(--color-info)]" checked={checked} aria-label={opt.label} onChange={() => onToggle(opt.value)} />
                  {opt.icon && <img src={opt.icon} alt="" className={cn('size-4 shrink-0 object-contain', opt.darkIconInLightMode && 'brightness-0 dark:brightness-100')} />}
                  {opt.customContent ?? <span>{opt.label}</span>}
                </label>
              );
            })}
          </div>
          {selected.length > 0 && <button className="kit-action kit-action-quiet mt-1 w-full justify-start text-xs" type="button" onClick={() => { onClear(); trigger.current?.focus(); }}><X className="size-3.5" aria-hidden="true" />Clear {label.toLowerCase()}</button>}
        </div>
      )}
    </div>
  );
}
