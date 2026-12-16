'use client';

import { useEffect, useRef, useState } from 'react';

export function useCopyFeedback(label: string, source?: unknown) {
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState('');
  const attempt = useRef(0);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    setCopied(false);
    setManual('');
    return () => {
      attempt.current += 1;
      window.clearTimeout(timer.current);
    };
  }, [source]);

  const copy = async (text: string) => {
    const current = ++attempt.current;
    window.clearTimeout(timer.current);
    setCopied(false);
    setManual('');
    try {
      await navigator.clipboard.writeText(text);
      if (attempt.current !== current) return;
      setCopied(true);
      timer.current = window.setTimeout(() => setCopied(false), 2200);
    } catch {
      if (attempt.current === current) setManual(text);
    }
  };

  const fallback = manual && (
    <label role="alert" className="flex w-full min-w-0 flex-col gap-1 text-xs text-rose-700 dark:text-rose-300">
      Clipboard unavailable. Select and copy this {label} manually, or retry.
      <input
        aria-label={`Manual ${label}`}
        readOnly
        value={manual}
        onFocus={(e) => e.target.select()}
        onClick={(e) => e.currentTarget.select()}
        className="min-w-0 w-full rounded-lg border border-border bg-base px-3 py-2 text-slate-900 dark:text-white font-mono"
      />
    </label>
  );

  return { copy, copied, fallback };
}
