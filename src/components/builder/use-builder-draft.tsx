'use client';

import { Suspense, useEffect, useEffectEvent, useRef, useState, type SetStateAction } from 'react';
import { useSearchParams } from 'next/navigation';
import characters from '@/data/characters.json';
import type { AdvancedTeamBuild, SSCharacter, TeamBuild } from '@/types';
import {
  BUILDER_QUERY_KEYS,
  preserveDraftBeforeImport,
  resolveBuilderImport,
  type BuilderImport,
} from '@/lib/builder-import';
import {
  hasAnyBuildContent,
  loadDraftBuildFromStorage,
  saveDraftBuildToStorage,
  type SavedPresetMode,
} from '@/lib/saved-presets';

function BuilderQuery({ onQuery }: { onQuery: (params: URLSearchParams) => void }) {
  const params = useSearchParams();
  const apply = useEffectEvent(onQuery);
  const last = useRef<string | null>(null);
  useEffect(() => {
    const query = params.toString();
    if (last.current === query) return;
    last.current = query;
    apply(new URLSearchParams(query));
  }, [params]);
  return null;
}

function consumeImportParams() {
  const url = new URL(window.location.href);
  if (!BUILDER_QUERY_KEYS.some((name) => url.searchParams.has(name))) return;
  for (const name of BUILDER_QUERY_KEYS) url.searchParams.delete(name);
  window.history.replaceState(null, '', url.pathname + url.search + url.hash);
}

function ImportPreview({ incoming, current, onCancel, onOpen }: {
  incoming: BuilderImport;
  current: string;
  onCancel: () => void;
  onOpen: (asCopy: boolean) => boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [failed, setFailed] = useState(false);
  const roster = Object.values(incoming.slots)
    .map(({ characterId }) => (characters as Record<string, SSCharacter>)[String(characterId)]?.name.EN)
    .filter(Boolean);
  const discs = [...(incoming.mainDiscs ?? []), ...(incoming.supportDiscs ?? [])].filter((d) => d.discId);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-labelledby="builder-import-title"
      onCancel={(e) => { e.preventDefault(); onCancel(); }}
      className="m-auto w-11/12 max-w-md rounded-2xl border border-border bg-surface-card p-5 text-slate-900 dark:text-white backdrop:bg-black/45"
    >
      <h2 id="builder-import-title" className="text-lg font-bold break-words">
        Open {incoming.name || 'this preset'}?
      </h2>
      <p className="mt-1 text-sm font-semibold text-teal-700 dark:text-teal-300">
        {roster.join(' · ') || 'No Trekkers'}
        {discs.length > 0 && ` · ${discs.length} ${discs.length === 1 ? 'disc' : 'discs'}`}
      </p>
      <p className="my-4 break-words text-sm">
        Your current draft, <strong>{current || 'Untitled squad'}</strong>, will stay in Saved Squads.
        Unsaved changes will be saved separately.
      </p>
      {failed && (
        <p role="alert" className="mb-3 text-sm text-rose-700 dark:text-rose-300">
          Couldn’t back up your draft. Check storage or free a saved slot, then try again. Nothing was replaced.
        </p>
      )}
      <footer className="flex flex-wrap gap-2 text-sm font-semibold">
        <button type="button" onClick={onCancel}
          className="cursor-pointer rounded-lg border border-border px-3 py-2 hover:bg-surface-hover">
          Keep my draft
        </button>
        {incoming.savedId && (
          <button type="button" onClick={() => setFailed(!onOpen(false))}
            className="cursor-pointer rounded-lg border border-border px-3 py-2 hover:bg-surface-hover">
            Open saved squad
          </button>
        )}
        <button type="button" onClick={() => setFailed(!onOpen(true))}
          className="cursor-pointer rounded-lg bg-amber-500 px-3 py-2 text-slate-950 hover:bg-amber-400">
          Open as a copy
        </button>
      </footer>
    </dialog>
  );
}

type Draft = TeamBuild & Partial<AdvancedTeamBuild>;

export function useBuilderDraft<T extends Draft>(mode: SavedPresetMode, initial: T) {
  const [build, setCurrent] = useState<T>(initial);
  const [pending, setPending] = useState<BuilderImport | null>(null);
  const [invalid, setInvalid] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const [ready, setReady] = useState(false);
  const stored = useRef(initial);

  // Only dirty drafts are written. Reloading an invalid URL, closing an untouched
  // tab, or viewing a preview must not clear or overwrite a draft.
  const flush = useEffectEvent(() => {
    if (!ready || build === stored.current) return true;
    if (!saveDraftBuildToStorage(mode, build)) return false;
    stored.current = build;
    return true;
  });

  useEffect(() => {
    if (!ready || build === stored.current) return;
    const timer = window.setTimeout(() => setSaveFailed(!flush()), 180);
    return () => window.clearTimeout(timer);
  }, [build, ready]);

  useEffect(() => {
    const save = () => { flush(); };
    window.addEventListener('pagehide', save);
    return () => {
      window.removeEventListener('pagehide', save);
      save();
    };
  }, []);

  const setBuild = (action: SetStateAction<T>) => setCurrent((prev) => {
    const next = typeof action === 'function' ? action(prev) : action;
    // A saved rotation is attached to specific seat occupants, not their replacements.
    if (prev.rotation && next.rotation === prev.rotation && next.slots !== prev.slots &&
      (Object.keys(prev.slots) as Array<keyof TeamBuild['slots']>).some(
        (slot) => next.slots[slot].characterId !== prev.slots[slot].characterId
      )) return { ...next, rotation: undefined };
    return next;
  });

  const fromImport = (incoming: BuilderImport, asCopy = false): T => {
    const { savedId, name, ...data } = incoming;
    return {
      ...initial,
      ...(mode === 'advanced' ? data : { slots: data.slots }),
      id: asCopy ? initial.id : savedId ?? initial.id,
      name: name || initial.name,
    };
  };

  const requestImport = (incoming: BuilderImport, current: T = build) => {
    if (!hasAnyBuildContent(fromImport(incoming))) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    if (hasAnyBuildContent(current)) {
      // Returning from Damage with this exact squad is a no-op. Keep the local
      // bookmark identity; matching a share's ID alone is never sufficient.
      const candidate = fromImport(incoming);
      if ((!incoming.savedId || incoming.savedId === current.id) &&
        (['name', 'slots', 'mainDiscs', 'supportDiscs', 'targetNotes', 'rotation'] as const).every(
          (key) => JSON.stringify(candidate[key]) === JSON.stringify(current[key])
        )) {
        consumeImportParams();
        return;
      }
      setPending(incoming);
      return;
    }
    setCurrent(fromImport(incoming));
    consumeImportParams();
  };

  const hydrate = (params: URLSearchParams) => {
    let current = build;
    if (!ready) {
      const draft = loadDraftBuildFromStorage(mode);
      if (draft) {
        current = fromImport({ ...draft.data, savedId: draft.id, name: draft.name });
        stored.current = current;
        setCurrent(current);
      }
      setReady(true);
    }
    const incoming = resolveBuilderImport(mode, params);
    if (incoming === undefined) return;
    if (!incoming) {
      setPending(null);
      setInvalid(true);
      return;
    }
    requestImport(incoming, current);
  };

  const dismiss = () => {
    setPending(null);
    setInvalid(false);
    consumeImportParams();
  };

  const notices = (
    <>
      <Suspense fallback={null}><BuilderQuery onQuery={hydrate} /></Suspense>
      {invalid && (
        <p role="alert" className="flex flex-wrap items-center gap-2 text-sm text-rose-700 dark:text-rose-300">
          Invalid or unavailable build link. Your draft hasn’t changed.
          <button type="button" className="cursor-pointer font-semibold underline" onClick={dismiss}>Dismiss</button>
        </p>
      )}
      {saveFailed && (
        <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">
          Can’t autosave this draft. Check browser storage or copy a share link before leaving.
        </p>
      )}
      {pending && (
        <ImportPreview
          incoming={pending}
          current={build.name}
          onCancel={dismiss}
          onOpen={(asCopy) => {
            if (!preserveDraftBeforeImport(mode, build)) return false;
            setCurrent(fromImport(pending, asCopy));
            setRevision((v) => v + 1);
            dismiss();
            return true;
          }}
        />
      )}
    </>
  );

  return { build, setBuild, requestImport, notices, revision, ready };
}
