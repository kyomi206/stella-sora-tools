'use client';

import { ArrowRight, Minus, Plus } from 'lucide-react';

interface LevelStepperProps {
  startLevel: number;
  targetLevel: number;
  onChange: (start: number, target: number) => void;
}

const PRESET_MILESTONES = [40, 50, 60, 70, 80, 90];
const stepButton = 'size-8 pointer-coarse:size-11 rounded-md bg-surface-elevated hover:bg-border border border-border disabled:opacity-40 flex items-center justify-center text-slate-800 cursor-pointer disabled:cursor-not-allowed touch-manipulation';

export function LevelStepper({ startLevel, targetLevel, onChange }: LevelStepperProps) {
  const currentStart = Math.max(1, Math.min(90, startLevel));
  const currentTarget = Math.max(currentStart, Math.min(90, targetLevel));

  const handleStartChange = (val: number) => {
    const clamped = Math.max(1, Math.min(90, val));
    onChange(clamped, Math.max(clamped, currentTarget));
  };

  const handleTargetChange = (val: number) => {
    onChange(currentStart, Math.max(currentStart, Math.min(90, val)));
  };

  const levels = [
    { label: 'Start', value: currentStart, min: 1, change: handleStartChange },
    { label: 'Target', value: currentTarget, min: currentStart, change: handleTargetChange },
  ];

  return (
    <section className="resource-level @container min-w-0 celestial-card rounded-xl p-3 sm:p-4 space-y-3">
      <header className="resource-level-header flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-border-subtle">
        <h3 className="text-sm sm:text-base font-bold text-slate-900">Level &amp; Breakthrough</h3>
        <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-800 tabular-nums">
          Lv. {currentStart}
          <ArrowRight className="size-3.5 text-slate-600" aria-label="to" />
          <strong>{currentTarget}</strong>
        </p>
      </header>

      <div className="resource-level-rows grid grid-cols-1 @lg:grid-cols-2 gap-3">
        {levels.map(({ label, value, min, change }) => (
          <div key={label} className="resource-level-row min-w-0 space-y-1">
            <div className="resource-level-pair flex flex-wrap items-center justify-between gap-1">
              <span className="text-xs font-medium text-slate-700">{label} Level</span>
              <div className="resource-level-stepper flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => change(value - 1)}
                  disabled={value <= min}
                  aria-label={`Decrease ${label.toLowerCase()} level`}
                  className={stepButton}
                >
                  <Minus className="size-3.5" aria-hidden="true" />
                </button>
                <span className="text-sm font-bold text-slate-900 w-6 text-center tabular-nums">{value}</span>
                <button
                  type="button"
                  onClick={() => change(value + 1)}
                  disabled={value >= 90}
                  aria-label={`Increase ${label.toLowerCase()} level`}
                  className={stepButton}
                >
                  <Plus className="size-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
            <input
              type="range"
              min={min}
              max={90}
              value={value}
              disabled={min === 90}
              aria-label={`${label} level slider`}
              onChange={(e) => change(Number(e.target.value))}
              className="resource-level-range celestial-slider w-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-600 dark:focus-visible:outline-teal-400"
            />
          </div>
        ))}
      </div>

      <div role="group" aria-label="Target level presets" className="resource-level-presets grid grid-cols-3 @lg:grid-cols-6 gap-1.5">
        <span aria-hidden="true" className="resource-presets-label hidden text-xs font-medium text-slate-600">Target presets</span>
        {PRESET_MILESTONES.map((level) => (
          <button
            key={level}
            type="button"
            disabled={level < currentStart}
            aria-pressed={currentTarget === level}
            title={level < currentStart ? 'Below your start level' : undefined}
            onClick={() => handleTargetChange(level)}
            className="text-xs h-8 pointer-coarse:h-11 rounded-md border font-medium transition-colors cursor-pointer bg-surface-elevated border-border text-slate-700 enabled:hover:border-slate-400 aria-pressed:bg-amber-500 aria-pressed:border-amber-600 aria-pressed:text-slate-950 aria-pressed:font-bold disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {level === 90 ? 'Max 90' : `Lv ${level}`}
          </button>
        ))}
      </div>
    </section>
  );
}
