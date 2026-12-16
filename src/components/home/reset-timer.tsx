'use client';

import { useEffect, useState } from 'react';

// Server daily reset is at 13:00 UTC-7 (which corresponds to 20:00 UTC)
const RESET_HOUR_UTC = 20;
const RESET_MINUTE_UTC = 0;

interface Countdown {
  days?: number;
  hours: number;
  minutes: number;
  seconds: number;
}

interface TimerState {
  daily: Countdown;
  weekly: Countdown;
  localResetText: string;
}

function computeTimerState(): TimerState {
  const now = new Date();

  // 1. Daily Reset: 13:00 UTC-7 = 20:00 UTC every day
  const nextDaily = new Date(now);
  nextDaily.setUTCHours(RESET_HOUR_UTC, RESET_MINUTE_UTC, 0, 0);
  if (now.getTime() >= nextDaily.getTime()) {
    nextDaily.setUTCDate(nextDaily.getUTCDate() + 1);
  }
  const diffDaily = Math.max(0, nextDaily.getTime() - now.getTime());

  // 2. Weekly Reset: Monday 13:00 UTC-7 (Monday 20:00 UTC)
  const nextWeekly = new Date(now);
  nextWeekly.setUTCHours(RESET_HOUR_UTC, RESET_MINUTE_UTC, 0, 0);
  let daysUntilMon = (1 - now.getUTCDay() + 7) % 7;
  if (daysUntilMon === 0 && now.getTime() >= nextWeekly.getTime()) {
    daysUntilMon = 7;
  }
  nextWeekly.setUTCDate(now.getUTCDate() + daysUntilMon);
  const diffWeekly = Math.max(0, nextWeekly.getTime() - now.getTime());

  let localText = '13:00 UTC-7';
  try {
    localText = nextDaily.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {}

  return {
    daily: {
      hours: Math.floor(diffDaily / (1000 * 60 * 60)),
      minutes: Math.floor((diffDaily % (1000 * 60 * 60)) / (1000 * 60)),
      seconds: Math.floor((diffDaily % (1000 * 60)) / 1000),
    },
    weekly: {
      days: Math.floor(diffWeekly / (1000 * 60 * 60 * 24)),
      hours: Math.floor((diffWeekly % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)),
      minutes: Math.floor((diffWeekly % (1000 * 60 * 60)) / (1000 * 60)),
      seconds: Math.floor((diffWeekly % (1000 * 60)) / 1000),
    },
    localResetText: localText,
  };
}

export function ResetTimer() {
  const [timerState, setTimerState] = useState<TimerState | null>(null);

  useEffect(() => {
    setTimerState(computeTimerState());
    const interval = setInterval(() => {
      setTimerState(computeTimerState());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <section
      aria-label="Server reset countdowns"
      className="flex min-w-0 flex-col justify-center border-t border-border px-3 py-1.5 sm:gap-1 sm:border-l sm:border-t-0 sm:px-4 sm:py-2.5"
    >
      <dl className="grid grid-cols-2 gap-4">
        <TimerReading label="Daily reset" countdown={timerState?.daily} />
        <TimerReading label="Weekly reset" countdown={timerState?.weekly} />
      </dl>
      <p className="text-xs leading-5 text-slate-600">
        {timerState ? `Resets at ${timerState.localResetText} local` : 'Resets at 20:00 UTC'}
      </p>
    </section>
  );
}

function TimerReading({ label, countdown }: { label: string; countdown?: Countdown }) {
  const { days = 0, hours, minutes, seconds } = countdown ?? {};
  const clock = [hours, minutes, seconds].map((part) => part === undefined ? '--' : String(part).padStart(2, '0')).join(':');

  return (
    <div>
      <dt className="text-xs font-medium leading-5 text-slate-600">{label}</dt>
      <dd className="text-base font-semibold leading-6 whitespace-nowrap tabular-nums xl:text-lg">
        {countdown ? (
          <time dateTime={`P${days}DT${hours}H${minutes}M${seconds}S`}>
            {days > 0 ? `${days}d ` : ''}{clock}
          </time>
        ) : <span aria-label="Loading countdown">{clock}</span>}
      </dd>
    </div>
  );
}
