'use client';

import { ArrowRight, Minus, Plus } from 'lucide-react';

interface LevelStepperProps {
  startLevel: number;
  targetLevel: number;
  onChange: (start: number, target: number) => void;
}

const PRESET_MILESTONES = [40, 50, 60, 70, 80, 90];
const stepButton = "resource-step grid size-8 cursor-pointer place-items-center rounded-md text-text touch-manipulation disabled:cursor-not-allowed disabled:opacity-40 pointer-coarse:size-11";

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
    <section className="resource-level kit-panel @container min-w-0 p-3.5 sm:p-4 space-y-3">
      <header className="resource-level-header flex flex-wrap items-center justify-between gap-2 pb-1">
        <h3 className="text-sm sm:text-base font-bold text-text">Level &amp; Breakthrough</h3>
        <p className="flex items-center gap-1.5 text-sm font-semibold text-text tabular-nums">
          Lv. {currentStart}
          <ArrowRight className="size-3.5 text-text-muted" aria-label="to" />
          <strong>{currentTarget}</strong>
        </p>
      </header>

      <div className="resource-level-rows grid grid-cols-1 @lg:grid-cols-2 gap-3">
        {levels.map(({ label, value, min, change }) => (
          <div key={label} className="resource-level-row min-w-0 space-y-1">
            <div className="resource-level-pair flex flex-wrap items-center justify-between gap-1">
              <span className="text-xs font-medium text-text-muted">{label} Level</span>
              <div className="resource-stepper resource-level-stepper flex items-center">
                <button
                  type="button"
                  onClick={() => change(value - 1)}
                  disabled={value <= min}
                  aria-label={`Decrease ${label.toLowerCase()} level`}
                  className={stepButton}
                >
                  <Minus className="size-3.5" aria-hidden="true" />
                </button>
                <span className="text-sm font-bold text-text w-6 text-center tabular-nums">{value}</span>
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
        <span aria-hidden="true" className="resource-presets-label hidden text-xs font-medium text-text-muted">Target presets</span>
        {PRESET_MILESTONES.map((level) => (
          <button
            key={level}
            type="button"
            disabled={level < currentStart}
            aria-pressed={currentTarget === level}
            title={level < currentStart ? 'Below your start level' : undefined}
            onClick={() => handleTargetChange(level)}
            className="kit-choice resource-preset h-8 text-xs pointer-coarse:h-11"
          >
            {level === 90 ? 'Max 90' : `Lv ${level}`}
          </button>
        ))}
      </div>
    </section>
  );
}
