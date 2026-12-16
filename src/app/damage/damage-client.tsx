'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import type { SSCharacter, SSDisc } from '@/types';
import charactersData from '@/data/characters.json';
import discsData from '@/data/discs.json';
import { TheoreticalDamageCalculator } from '@/components/builder/theoretical-damage-calculator';
import { damageSelectionHref, resolveDamageSelection } from '@/lib/calculator/damage-selection';
import {
  loadSavedPresetsFromStorage,
  type SavedPresetRecord,
} from '@/lib/saved-presets';

const CHARACTERS = charactersData as Record<string, SSCharacter>;
const DISCS = discsData as Record<string, SSDisc>;

const LOADING = <p role="status" className="p-6 text-sm text-slate-600">Loading builds…</p>;

function DamageContent() {
  const search = useSearchParams();
  const [saved, setSaved] = useState<SavedPresetRecord[] | null>(null);

  useEffect(() => {
    setSaved(loadSavedPresetsFromStorage());
  }, []);

  const selection = useMemo(
    () => saved && resolveDamageSelection(search, saved, CHARACTERS, DISCS),
    [search, saved]
  );
  if (!selection || !saved) return LOADING;

  const { build, advancedHref, savedId, error, starterName } = selection;
  const select = (id: string) => {
    window.history.replaceState(null, '', damageSelectionHref(search, id));
  };

  return (
    <section aria-label="Damage calculator" className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-6">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface-card p-4">
        {build ? (
          <p role="status" className="min-w-0 break-words text-sm text-slate-600 dark:text-slate-400">
            {starterName ? 'Starter Trekker: ' : 'Synced build: '}
            <strong className="font-semibold text-slate-900 dark:text-white">
              {starterName ?? build.name}
            </strong>
          </p>
        ) : (
          <hgroup className="w-full space-y-1">
            <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              Team Damage Calculator
            </h1>
            {error && <p role="alert" className="text-sm font-semibold text-rose-700 dark:text-rose-400">{error}</p>}
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {saved.length > 0
                ? 'Pick a saved build or start a squad in the Advanced Visualizer.'
                : 'Choose your Trekkers in the Advanced Visualizer, then open Damage Calculator from your squad.'}
            </p>
          </hgroup>
        )}

        <nav aria-label="Build controls" className="flex min-w-0 flex-wrap items-center gap-3">
          {saved.length > 0 && (
            <label className="flex min-w-0 flex-wrap items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-400">
              Load saved builds
              <select
                value={savedId}
                onChange={(event) => select(event.target.value)}
                aria-label="Load saved builds"
                className="min-h-10 min-w-0 max-w-full rounded-lg border border-border bg-surface-card px-2.5 py-1 text-xs font-semibold text-slate-800 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/35 sm:max-w-64 dark:text-white"
              >
                <option value="">{savedId ? 'Clear selection' : 'Select saved build…'}</option>
                {saved.map((item) => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </select>
            </label>
          )}
          <Link
            href={advancedHref}
            className="press-feedback inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border bg-surface-subtle px-3 py-2 text-xs font-bold text-teal-700 transition-colors hover:bg-surface-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/70 dark:text-teal-400"
          >
            {build && <ArrowLeft className="size-3.5" aria-hidden="true" />}
            {build ? 'Edit in Advanced Visualizer' : 'Open Advanced Visualizer'}
          </Link>
          {(build || error) && (
            <button
              type="button"
              onClick={() => select('')}
              className="min-h-10 rounded-md px-2 text-xs font-semibold text-slate-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/70 dark:text-slate-400"
            >
              {build ? 'Clear selection' : 'Dismiss'}
            </button>
          )}
        </nav>
      </header>

      {build && (
        <TheoreticalDamageCalculator
          key={advancedHref}
          build={build}
          characters={CHARACTERS}
          discs={DISCS}
        />
      )}
    </section>
  );
}

export function DamageClient() {
  return (
    <Suspense fallback={LOADING}>
      <DamageContent />
    </Suspense>
  );
}
