'use client';

import { useEffect } from 'react';
import './globals.css';
import { RotateCcw, Home } from 'lucide-react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Global application error:', error);
  }, [error]);

  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex items-center justify-center bg-base text-text font-sans p-4">
        <div className="flex flex-col items-center justify-center text-center p-8 sm:p-12 kit-panel min-h-[320px] max-w-lg w-full">
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mb-2">
            Something went wrong
          </h1>

          <p className="max-w-md text-sm text-slate-600 dark:text-slate-400 mb-6 leading-relaxed">
            A critical error occurred while running the application.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => reset()}
              className="kit-action kit-action-primary min-h-11"
            >
              <RotateCcw className="size-4" aria-hidden="true" />
              <span>Try again</span>
            </button>

            <a
              href="/"
              className="kit-action kit-action-secondary min-h-11"
            >
              <Home className="size-4" aria-hidden="true" />
              <span>Back to Home</span>
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}
