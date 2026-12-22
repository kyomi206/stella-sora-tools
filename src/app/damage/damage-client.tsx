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
    <section aria-label="Damage calculator" className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
      <header className="kit-panel flex flex-wrap items-center justify-between gap-4 p-4 sm:p-6">
        {build ? (
          <p role="status" className="min-w-0 break-words text-sm text-slate-600 dark:text-slate-400">
            {starterName ? 'Starter Trekker: ' : 'Synced build: '}
            <strong className="font-semibold text-slate-900 dark:text-white">
              {starterName ?? build.name}
            </strong>
          </p>
        ) : (
          <hgroup className="w-full space-y-1">
            <h1 className="text-2xl font-bold tracking-tight text-text sm:text-3xl">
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
                className="kit-field min-h-10 min-w-0 max-w-full px-3 text-xs font-semibold sm:max-w-64"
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
            className={`kit-action text-xs ${build ? "kit-action-secondary" : "kit-action-primary"}`}
          >
            {build && <ArrowLeft className="size-3.5" aria-hidden="true" />}
            {build ? 'Edit in Advanced Visualizer' : 'Open Advanced Visualizer'}
          </Link>
          {(build || error) && (
            <button
              type="button"
              onClick={() => select('')}
              className="kit-action kit-action-quiet text-xs"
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
