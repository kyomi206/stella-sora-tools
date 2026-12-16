'use client';

import { SkillRankRange, CharacterUpgradeInfo } from '@/lib/calculator/resource-engine';
import { getSkillIconUrl } from '@/lib/calculator/material-icons';
import { Minus, Plus, RotateCcw } from 'lucide-react';

interface SkillsState {
  combat: SkillRankRange;
  support: SkillRankRange;
  ultimate: SkillRankRange;
  normal: SkillRankRange;
}

interface SkillsMatrixProps {
  skills: SkillsState;
  character: CharacterUpgradeInfo | null;
  onChange: (key: keyof SkillsState, current: number, target: number) => void;
  onBulkSet: (target: number) => void;
  onReset: () => void;
}

interface TrackConfig {
  key: keyof SkillsState;
  label: string;
  defaultName: string;
}

const TRACKS: TrackConfig[] = [
  {
    key: 'combat',
    label: 'Combat Skill',
    defaultName: 'Combat Skill',
  },
  {
    key: 'support',
    label: 'Support Skill',
    defaultName: 'Support Skill',
  },
  {
    key: 'ultimate',
    label: 'Ultimate Skill',
    defaultName: 'Ultimate Skill',
  },
  {
    key: 'normal',
    label: 'Normal Attack',
    defaultName: 'Normal Attack',
  },
];

const rankFields = ['current', 'target'] as const;
const stepButton = 'size-8 pointer-coarse:size-11 rounded-md bg-surface-elevated hover:bg-border border border-border disabled:opacity-40 flex items-center justify-center text-slate-800 cursor-pointer disabled:cursor-not-allowed touch-manipulation';

function syncSkillIcon(image: HTMLImageElement | null) {
  if (image) image.toggleAttribute('data-loaded', image.complete && image.naturalWidth > 0);
}

export function SkillsMatrix({ skills, character, onChange, onBulkSet, onReset }: SkillsMatrixProps) {
  const getSkillMeta = (track: TrackConfig): { name: string; icon?: string } => {
    if (!character) return { name: track.defaultName };
    if (track.key === 'combat') return { name: character.skill?.name || track.defaultName, icon: character.skill?.icon };
    if (track.key === 'support') return { name: character.supportSkill?.name || track.defaultName, icon: character.supportSkill?.icon };
    if (track.key === 'ultimate') return { name: character.ultimate?.name || track.defaultName, icon: character.ultimate?.icon };
    if (track.key === 'normal') return { name: character.normalAtk?.name || track.defaultName, icon: character.normalAtk?.icon };
    return { name: track.defaultName };
  };

  const handleCurrentChange = (key: keyof SkillsState, newCurrent: number) => {
    const clampedCurrent = Math.max(1, Math.min(10, newCurrent));
    const currentTarget = skills[key]?.target ?? 1;
    const clampedTarget = Math.max(clampedCurrent, currentTarget);
    onChange(key, clampedCurrent, clampedTarget);
  };

  const handleTargetChange = (key: keyof SkillsState, newTarget: number) => {
    const currentStart = skills[key]?.current ?? 1;
    const clampedTarget = Math.max(currentStart, Math.min(10, newTarget));
    onChange(key, currentStart, clampedTarget);
  };

  return (
    <section className="resource-skills @container min-w-0 celestial-card rounded-xl p-3 sm:p-4 space-y-3">
      <header className="resource-skills-header flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-border-subtle">
        <h3 className="text-sm sm:text-base font-bold text-slate-900">Skill upgrades</h3>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onBulkSet(10)}
            className="resource-skills-max text-xs h-8 pointer-coarse:h-11 px-2.5 rounded-md bg-amber-500 hover:bg-amber-400 border border-amber-600 text-slate-950 font-semibold transition-colors cursor-pointer"
          >
            All Max (10)
          </button>
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1 text-xs h-8 pointer-coarse:h-11 px-2 rounded-md bg-surface-elevated hover:bg-border border border-border text-slate-700 transition-colors cursor-pointer"
            title="Set all target ranks to their current ranks"
          >
            <RotateCcw className="size-3" aria-hidden="true" />
            <span>No skill upgrades</span>
          </button>
        </div>
      </header>

      <div className="resource-skill-list grid grid-cols-1 @lg:grid-cols-2 gap-3">
        <div aria-hidden="true" className="resource-skill-columns hidden text-xs font-semibold text-slate-600">
          <span>Skill</span>
          <span>Current</span>
          <span>Target</span>
        </div>
        {TRACKS.map((track) => {
          const state = skills[track.key] || { current: 1, target: 1 };
          const { name: skillName, icon: skillIcon } = getSkillMeta(track);
          const skillIconUrl = getSkillIconUrl(skillIcon);
          const isUpgraded = state.target > state.current;

          return (
            <article
              key={track.key}
              data-resource-skill={track.key}
              className="resource-skill-row @container min-w-0 rounded-lg border border-border bg-surface-subtle p-3 space-y-2.5"
            >
              <div className="resource-skill-identity flex items-center gap-2.5">
                <div className="resource-skill-icon relative size-10 rounded-lg border border-border bg-base overflow-hidden shrink-0 flex items-center justify-center">
                  <span className="text-xs font-semibold text-slate-600" aria-hidden="true">{skillName.charAt(0)}</span>
                  {skillIconUrl && (
                    <img
                      key={skillIconUrl}
                      src={skillIconUrl}
                      alt=""
                      width={40}
                      height={40}
                      ref={syncSkillIcon}
                      className="absolute inset-0 w-full h-full object-contain p-0.5 invert dark:invert-0"
                      onLoad={(e) => syncSkillIcon(e.currentTarget)}
                    />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                    <span className="font-medium text-slate-600">{track.label}</span>
                    <span
                      className={`resource-skill-delta font-bold tabular-nums whitespace-nowrap ${isUpgraded
                        ? 'bg-amber-500 text-slate-950 rounded px-1.5 py-0.5'
                        : 'text-slate-600'
                      }`}
                    >
                      {isUpgraded ? `Lv ${state.current} → ${state.target}` : `Lv ${state.current}`}
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 truncate" title={skillName}>
                    {skillName}
                  </h4>
                </div>
              </div>

              <div className="resource-skill-rank-controls grid grid-cols-1 @3xs:grid-cols-2 gap-2 border-t border-border pt-2">
                {rankFields.map((field) => {
                  const value = state[field];
                  const min = field === 'current' ? 1 : state.current;
                  const change = field === 'current' ? handleCurrentChange : handleTargetChange;
                  return (
                    <div key={field} className={`resource-skill-${field} flex flex-wrap items-center justify-between gap-1 @3xs:flex-col @sm:flex-row`}>
                      <span className="resource-skill-rank-label text-xs text-slate-600 font-medium capitalize">{field}</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => change(track.key, value - 1)}
                          disabled={value <= min}
                          aria-label={`Decrease ${field} level for ${track.label}`}
                          className={stepButton}
                        >
                          <Minus className="size-3.5" aria-hidden="true" />
                        </button>
                        <span className="text-sm font-bold text-slate-900 w-5 text-center tabular-nums">
                          {value}
                        </span>
                        <button
                          type="button"
                          onClick={() => change(track.key, value + 1)}
                          disabled={value >= 10}
                          aria-label={`Increase ${field} level for ${track.label}`}
                          className={stepButton}
                        >
                          <Plus className="size-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              <input
                type="range"
                min={state.current}
                max={10}
                value={state.target}
                disabled={state.current >= 10}
                aria-label={`Target level slider for ${track.label}`}
                onChange={(e) => handleTargetChange(track.key, Number(e.target.value))}
                className="resource-skill-range celestial-slider w-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-600 dark:focus-visible:outline-teal-400"
              />
            </article>
          );
        })}
      </div>
    </section>
  );
}
