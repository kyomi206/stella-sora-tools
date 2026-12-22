import Link from 'next/link';
import { Home } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="flex flex-col gap-6 max-w-4xl mx-auto px-4 py-12">
      <div className="flex flex-col items-center justify-center text-center p-8 sm:p-12 kit-panel min-h-[320px]">
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mb-2">
          Page not found
        </h1>

        <p className="max-w-md text-sm text-slate-600 dark:text-slate-400 mb-6 leading-relaxed">
          The page you are looking for does not exist or has been moved.
        </p>

        <Link
          href="/"
          className="kit-action kit-action-primary min-h-11"
        >
          <Home className="size-4" aria-hidden="true" />
          <span>Back to Home</span>
        </Link>
      </div>
    </div>
  );
}
