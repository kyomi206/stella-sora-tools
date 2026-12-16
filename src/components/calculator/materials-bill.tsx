'use client';

import { Fragment, useEffect, useState } from 'react';
import { Check, Coins, Copy } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { CalculationParams, MaterialTally, SkillRankRange } from '@/lib/calculator/resource-engine';
import { getMaterialIconUrl, MATERIAL_DATA } from '@/lib/calculator/material-icons';
import './material-icon-frames.css';

interface MaterialsBillProps {
  tally: MaterialTally;
  trekkerName: string;
  startLevel: number;
  targetLevel: number;
  skills: CalculationParams['skills'];
  variant?: 'desktop';
}

const formatNumber = new Intl.NumberFormat('en-US').format;
const exclusions = 'Excludes leveling EXP and other ordinary level-up costs.';
const emptyMessage = 'No breakthroughs or skill upgrades in this range.';
// StellaDB uses M (not N) for tier-one breakthrough and skill materials.
const frameByRarity: Partial<Record<number, string>> = { 1: 'SSR', 2: 'SR', 3: 'R', 4: 'M' };
const rankRange = ({ current, target }: SkillRankRange) => `${current} → ${target}`;

function MaterialIconItem({ name, compact = false }: { name: string; compact?: boolean }) {
  const [failed, setFailed] = useState(false);
  const iconUrl = getMaterialIconUrl(name);
  const metadata = MATERIAL_DATA[name];
  const frame = metadata && frameByRarity[metadata.rarity];

  return (
    <span
      aria-hidden="true"
      data-item-frame={frame}
      className={cn(
        'resource-material-icon grid shrink-0 place-items-center text-xs font-bold',
        compact ? 'size-6' : 'size-8',
        frame ? 'text-slate-950' : 'rounded-md border border-border bg-surface-subtle text-slate-600'
      )}
    >
      {iconUrl && !failed ? (
        <img
          src={iconUrl}
          alt=""
          width={compact ? 24 : 32}
          height={compact ? 24 : 32}
          className="size-full object-contain"
          ref={image => {
            // The CDN request can fail before React attaches onError during hydration.
            if (image?.complete && !image.naturalWidth) setFailed(true);
          }}
          onError={() => setFailed(true)}
        />
      ) : name === 'Dorra' ? (
        <Coins className={compact ? 'size-4' : 'size-5'} />
      ) : name.charAt(0)}
    </span>
  );
}

function CopyBill({ text, compact = false }: { text: string; compact?: boolean }) {
  const [status, setStatus] = useState<'idle' | 'pending' | 'copied' | 'manual'>('idle');

  useEffect(() => {
    if (status !== 'copied') return;
    const timer = window.setTimeout(() => setStatus('idle'), 2200);
    return () => window.clearTimeout(timer);
  }, [status]);

  async function copy() {
    setStatus('pending');
    try {
      await navigator.clipboard.writeText(text);
      setStatus('copied');
    } catch {
      setStatus('manual');
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={copy}
        disabled={status === 'pending'}
        className={cn(
          'press-feedback inline-flex items-center justify-center gap-1.5 rounded-lg border border-border px-2.5 text-xs font-semibold text-slate-800 cursor-pointer hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700',
          compact ? 'min-h-8 pointer-coarse:min-h-11' : 'min-h-10'
        )}
      >
        {status === 'copied' ? <Check className="size-4 text-emerald-700" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
        <span aria-live="polite">{status === 'copied' ? 'Copied' : 'Copy Bill'}</span>
      </button>
      {status === 'manual' && (
        <label className="col-span-full grid gap-1 text-xs text-slate-700">
          <span role="alert">Clipboard unavailable. Select and copy the bill below.</span>
          <textarea
            readOnly
            aria-label="Manual bill"
            rows={5}
            value={text}
            onFocus={event => event.currentTarget.select()}
            onClick={event => event.currentTarget.select()}
            className="min-w-0 rounded-lg border border-border bg-surface-subtle p-2 text-slate-900"
          />
        </label>
      )}
    </>
  );
}

export function MaterialsBill({ tally, trekkerName, startLevel, targetLevel, skills, variant }: MaterialsBillProps) {
  const desktop = variant === 'desktop';
  const levelRange = `Lv. ${startLevel} → ${targetLevel}`;
  const ranks = [
    ['Combat', rankRange(skills.combat)],
    ['Support', rankRange(skills.support)],
    ['Ultimate', rankRange(skills.ultimate)],
    ['Normal', rankRange(skills.normal)],
  ];
  const groups = [
    { label: 'Breakthrough', dorra: tally.breakthroughDorra, items: tally.breakthroughItems },
    { label: 'Skills', dorra: tally.skillDorra, items: tally.skillItems },
  ];
  const typeCount = tally.allMaterials.length;
  const billText = [
    `${trekkerName} · ${levelRange}`,
    ranks.map(([name, range]) => `${name} ${range}`).join(' · '),
    `Total Dorra: ${formatNumber(tally.dorra)}`,
    ...groups.map(group => `${group.label}: ${formatNumber(group.dorra)} Dorra`),
    ...groups.flatMap(({ label, items }) => items.length ? [
      '',
      `${label} materials:`,
      ...items.map(item => `${item.name} ×${formatNumber(item.count)}`),
    ] : []),
    ...(typeCount ? [] : [emptyMessage]),
    '',
    exclusions,
  ].join('\n');

  return (
    <section
      aria-label="Materials Needed"
      className={cn(
        'rounded-xl border border-border text-sm text-slate-900 tabular-nums',
        desktop ? 'min-w-0 bg-surface-card' : 'space-y-3 bg-surface p-3 sm:p-4'
      )}
    >
      <header className={cn('grid grid-cols-[1fr_auto] items-center gap-2', desktop && 'px-3.5 py-2')}>
        <h3 className="font-bold">Materials Needed</h3>
        <CopyBill key={billText} text={billText} compact={desktop} />
      </header>

      {!desktop && <section className="space-y-1.5">
        <p className="flex flex-wrap items-baseline justify-between gap-x-2">
          <strong className="wrap-anywhere">{trekkerName}</strong>
          <span className="font-semibold">{levelRange}</span>
        </p>
        <ul aria-label="Skill ranks" className="grid grid-cols-2 gap-x-5 gap-y-1 text-xs text-slate-600">
          {ranks.map(([name, range]) => (
            <li key={name} className="flex flex-wrap justify-between gap-x-1">
              {name}<strong className="whitespace-nowrap font-semibold text-slate-800">{range}</strong>
            </li>
          ))}
        </ul>
      </section>}

      <dl className={cn(
        'grid grid-cols-[1fr_auto] items-center gap-x-2 gap-y-1 border-y border-border py-2 text-xs text-slate-600',
        desktop && 'bg-surface-subtle px-3.5'
      )}>
        <dt className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
          <MaterialIconItem name="Dorra" compact={desktop} />Total Dorra
        </dt>
        <dd className={cn('text-right font-extrabold', desktop ? 'text-2xl' : 'text-xl', desktop && tally.dorra === 0 ? 'text-slate-700' : 'text-amber-700')}>
          {formatNumber(tally.dorra)}
        </dd>
        {groups.map(({ label, dorra }) => (
          <Fragment key={label}>
            <dt>{label}</dt>
            <dd className="text-right font-semibold text-slate-800">{formatNumber(dorra)}</dd>
          </Fragment>
        ))}
      </dl>

      <section className={desktop ? 'space-y-2 px-3.5 py-2.5' : 'space-y-2.5'}>
        <header className="flex items-baseline justify-between gap-2">
          <h4 className="font-bold">Upgrade Materials</h4>
          <span className="text-xs text-slate-600">{typeCount} {typeCount === 1 ? 'type' : 'types'}</span>
        </header>
        {typeCount === 0 && <p className="text-sm text-slate-700">{emptyMessage}</p>}
        {groups.map(({ label, items }) => items.length > 0 && (
          <section key={label} className={desktop ? 'space-y-0.5' : 'space-y-1'}>
            <h5 className="text-xs font-semibold text-slate-600">{label}</h5>
            <ul className={desktop ? 'divide-y divide-border-subtle' : 'space-y-1.5'}>
              {items.map(item => (
                <li key={item.name} className={cn('material-row flex items-center gap-2', desktop && 'min-h-8 py-0.5 leading-tight')}>
                  <MaterialIconItem name={item.name} compact={desktop} />
                  <span className="min-w-0 flex-1 wrap-anywhere text-slate-800">{item.name}</span>
                  <strong className="shrink-0 text-right">×{formatNumber(item.count)}</strong>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </section>
      <p className={cn('border-t border-border text-xs text-slate-600', desktop ? 'px-3.5 py-2.5' : 'pt-2')}>{exclusions}</p>
    </section>
  );
}
