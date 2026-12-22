'use client';

import { useState } from 'react';
import { useCopyFeedback } from './use-copy-feedback';
import { createEmptyDiscsAndNotes } from '@/lib/saved-presets';
import { useRouter } from 'next/navigation';
import { Check, ChevronDown, Copy, KeyRound, SlidersHorizontal } from 'lucide-react';
import { TeamBuild } from '@/types';
import {
  AdvancedPresetData,
  normalizeAdvancedPresetCodeInput,
  packAdvancedPresetCode,
  packPresetCode,
  unpackAdvancedPresetCode,
  unpackPresetCode,
} from '@/lib/preset-code';

interface PresetCodeBarProps {
  slots: TeamBuild['slots'];
  onLoadSlots: (slots: TeamBuild['slots']) => void;
  advancedBuild?: AdvancedPresetData;
  onLoadAdvancedBuild?: (data: AdvancedPresetData) => void;
}

export function PresetCodeBar({
  slots,
  onLoadSlots,
  advancedBuild,
  onLoadAdvancedBuild,
}: PresetCodeBarProps) {
  const router = useRouter();
  const [codeInput, setCodeInput] = useState('');
  const [statusMessage, setStatusMessage] = useState<{
    kind: 'error' | 'success';
    text: string;
  } | null>(null);

  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false);
  const [advCodeInput, setAdvCodeInput] = useState('');
  const [advStatusMessage, setAdvStatusMessage] = useState<{
    kind: 'error' | 'success';
    text: string;
  } | null>(null);

  const generatedCode = packPresetCode(slots);
  const generatedAdvCode = packAdvancedPresetCode(
    advancedBuild ?? { slots, ...createEmptyDiscsAndNotes() }
  );

  const standardCopy = useCopyFeedback('preset code', generatedCode);
  const advancedCopy = useCopyFeedback('advanced preset code', generatedAdvCode);

  const handleLoad = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = codeInput.trim();
    if (!trimmed) {
      setStatusMessage({
        kind: 'error',
        text: 'Paste an in-game Stella Sora preset code first.',
      });
      return;
    }

    const parsed = unpackPresetCode(trimmed);
    if (!parsed) {
      setStatusMessage({
        kind: 'error',
        text: 'Invalid preset code. Expected a 36-character Stella Sora preset code.',
      });
      return;
    }

    setStatusMessage(null);
    onLoadSlots(parsed);
  };

  const handleLoadAdvanced = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = advCodeInput.trim();
    if (!trimmed) {
      setAdvStatusMessage({
        kind: 'error',
        text: 'Paste an Advanced Preset Code first.',
      });
      return;
    }

    const parsed = unpackAdvancedPresetCode(trimmed);
    if (!parsed) {
      if (unpackPresetCode(trimmed)) {
        setAdvStatusMessage({
          kind: 'error',
          text: 'That is a standard in-game preset code — paste it in the bar above.',
        });
        return;
      }
      setAdvStatusMessage({
        kind: 'error',
        text: 'Invalid Advanced Preset Code.',
      });
      return;
    }

    if (onLoadAdvancedBuild) {
      setAdvStatusMessage(null);
      onLoadAdvancedBuild(parsed);
      return;
    }

    const normalized = normalizeAdvancedPresetCodeInput(trimmed);
    if (normalized) {
      router.push(`/builder/advanced?adv=${encodeURIComponent(normalized)}`);
    }
  };

  return (
    <div className="kit-panel flex flex-col gap-2 p-4 sm:px-6">
      <form onSubmit={handleLoad} className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <label
            htmlFor="stella-sora-preset-code-input"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-white/90 shrink-0"
          >
            <KeyRound className="size-3.5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
            <span>In-Game Preset Code</span>
          </label>

          <input
            id="stella-sora-preset-code-input"
            type="text"
            value={codeInput}
            onChange={(e) => {
              setCodeInput(e.target.value);
              if (statusMessage?.kind === 'error') {
                setStatusMessage(null);
              }
            }}
            placeholder="Paste Stella Sora preset code…"
            aria-label="Stella Sora preset code"
            suppressHydrationWarning
            className="kit-field w-full min-w-0 flex-1 basis-52 px-3 py-2 font-mono text-xs sm:text-sm"
          />

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="submit"
              className="kit-action kit-action-secondary text-xs"
            >
              Load Preset
            </button>

            <button
              type="button"
              onClick={() => { if (generatedCode) { setStatusMessage(null); void standardCopy.copy(generatedCode); } }}
              disabled={!generatedCode}
              aria-live="polite"
              title={
                generatedCode
                  ? `Copy in-game preset code (${generatedCode})`
                  : 'Assign all 3 Trekker slots to generate an in-game preset code'
              }
              className="kit-action kit-action-quiet text-xs"
            >
              {standardCopy.copied ? (
                <>
                  <Check className="size-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  <span className="text-emerald-600 dark:text-emerald-400">Code Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="size-3.5" aria-hidden="true" />
                  <span>Copy Code</span>
                </>
              )}
            </button>
          </div>
        </div>

        {standardCopy.fallback}
        {statusMessage && (
          <p
            role={statusMessage.kind === 'error' ? 'alert' : 'status'}
            aria-live="polite"
            className={
              statusMessage.kind === 'error'
                ? 'text-xs font-medium text-rose-600 dark:text-rose-400'
                : 'text-xs font-medium text-emerald-600 dark:text-emerald-400'
            }
          >
            {statusMessage.text}
          </p>
        )}
      </form>

      <div className="flex items-center">
        <button
          type="button"
          onClick={() => setIsAdvancedOpen((prev) => !prev)}
          aria-expanded={isAdvancedOpen}
          aria-controls="advanced-preset-code-panel"
          className="kit-action kit-action-quiet text-xs"
        >
          <span>Advanced codes</span>
          <ChevronDown
            className={`size-3 transition-transform duration-150 ${isAdvancedOpen ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>
      </div>

      {isAdvancedOpen && (
        <form
          id="advanced-preset-code-panel"
          onSubmit={handleLoadAdvanced}
          className="kit-well flex flex-col gap-3 p-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="advanced-preset-code-input"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-white/90"
            >
              <SlidersHorizontal
                className="size-3.5 text-amber-600 dark:text-amber-400"
                aria-hidden="true"
              />
              <span>Advanced Preset Code</span>
            </label>
            <span className="text-[11px] text-slate-500 dark:text-white/55">
              Includes Trekkers, Discs (Lv &amp; Crescendo), and Musical Notes
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <input
              id="advanced-preset-code-input"
              type="text"
              value={advCodeInput}
              onChange={(e) => {
                setAdvCodeInput(e.target.value);
                if (advStatusMessage?.kind === 'error') {
                  setAdvStatusMessage(null);
                }
              }}
              placeholder="Paste Advanced Preset Code…"
              aria-label="Advanced preset code"
              suppressHydrationWarning
              className="kit-field w-full min-w-0 flex-1 basis-52 px-3 py-2 font-mono text-xs sm:text-sm"
            />

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="submit"
                className="kit-action kit-action-secondary text-xs"
              >
                Load Preset
              </button>

              <button
                type="button"
                onClick={() => { if (generatedAdvCode) { setAdvStatusMessage(null); void advancedCopy.copy(generatedAdvCode); } }}
                disabled={!generatedAdvCode}
                aria-live="polite"
                title={
                  generatedAdvCode
                    ? 'Copy Advanced Preset Code (Trekkers, Discs & Notes)'
                    : 'Assign at least one Trekker, Disc, or Musical Note to generate a code'
                }
                className="kit-action kit-action-quiet text-xs"
              >
                {advancedCopy.copied ? (
                  <>
                    <Check className="size-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    <span className="text-emerald-600 dark:text-emerald-400">Code Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="size-3.5" aria-hidden="true" />
                    <span>Copy Code</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {advancedCopy.fallback}
          {advStatusMessage && (
            <p
              role={advStatusMessage.kind === 'error' ? 'alert' : 'status'}
              aria-live="polite"
              className={
                advStatusMessage.kind === 'error'
                  ? 'text-xs font-medium text-rose-600 dark:text-rose-400'
                  : 'text-xs font-medium text-emerald-600 dark:text-emerald-400'
              }
            >
              {advStatusMessage.text}
            </p>
          )}
        </form>
      )}
    </div>
  );
}
