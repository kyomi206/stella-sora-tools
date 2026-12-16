'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { ACTIVE_DRAFT_STORAGE_KEY } from '@/lib/active-draft-key';
import type { SavedPresetMode } from '@/lib/saved-presets';

const START = { href: '/builder', label: 'Start a Squad', mode: null } as const;
const RESUME = {
  basic: { href: '/builder', label: 'Resume Squad', mode: 'basic' },
  advanced: { href: '/builder/advanced', label: 'Resume Squad', mode: 'advanced' },
} as const;

function readDraftSnapshot(): string | null {
  try {
    return window.localStorage.getItem(ACTIVE_DRAFT_STORAGE_KEY);
  } catch {
    return null;
  }
}

function subscribe(notify: () => void) {
  const storageChanged = (event: StorageEvent) => {
    if (event.key === null || event.key === ACTIVE_DRAFT_STORAGE_KEY) notify();
  };
  window.addEventListener('storage', storageChanged);
  window.addEventListener('pageshow', notify);
  return () => {
    window.removeEventListener('storage', storageChanged);
    window.removeEventListener('pageshow', notify);
  };
}

const serverSnapshot = () => null;

export function useResumeSquad() {
  const raw = useSyncExternalStore(subscribe, readDraftSnapshot, serverSnapshot);
  const [resolved, setResolved] = useState<{ raw: string; mode: SavedPresetMode | null }>();

  useEffect(() => {
    if (!raw) return;
    let active = true;
    // Decode only when a draft exists; the codec also imports the game databases.
    void import('@/lib/resume-squad').then(({ getLatestDraftMode }) => {
      if (active) setResolved({ raw, mode: getLatestDraftMode(raw) });
    }).catch(() => {
      // Keep the starter link usable if the validator cannot load.
      if (active) setResolved({ raw, mode: null });
    });
    return () => { active = false; };
  }, [raw]);

  const mode = resolved?.raw === raw ? resolved.mode : null;
  return {
    ...(mode ? RESUME[mode] : START),
    pending: Boolean(raw && resolved?.raw !== raw),
  };
}
