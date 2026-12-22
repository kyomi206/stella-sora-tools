'use client';

import Link from 'next/link';
import { version } from '../../../package.json';
import { usePathname } from 'next/navigation';
import { getFeedbackHref } from '@/lib/feedback/validation';

export function Footer() {
  const pathname = usePathname();
  return (
    <footer className="shell-footer w-full py-5 px-4 sm:px-6 text-xs text-text-muted">
      <div className="max-w-6xl mx-auto flex flex-col items-start justify-between gap-3 lg:flex-row lg:items-center lg:gap-6">
        <div className="flex flex-col gap-1 text-left">
          <p className="font-medium text-text">
            Stella Sora Tools v{version}
          </p>
          <p className="text-text-muted">
            Stella Sora and all related assets, characters, and trademarks are property of Yostar.
          </p>
        </div>

        <nav aria-label="Footer links" className="flex flex-wrap items-center gap-x-3 gap-y-0 text-text-muted">
          <Link
            href={getFeedbackHref(pathname)}
            className="shell-footer-link"
          >
            Feedback
          </Link>
          <Link
            href="/credits"
            className="shell-footer-link"
          >
            Credits
          </Link>
          <a
            href="https://github.com/kyomi206/stella-sora-tools"
            target="_blank"
            rel="noopener noreferrer"
            className="shell-footer-link"
          >
            GitHub repository
          </a>
          <a
            href="https://stellasora.miraheze.org/wiki/Stella_Sora_Wiki"
            target="_blank"
            rel="noopener noreferrer"
            className="shell-footer-link"
          >
            Miraheze Wiki
          </a>
          <a
            href="https://noyanoya.vercel.app/"
            target="_blank"
            rel="noopener noreferrer"
            className="shell-footer-link"
          >
            Noya Builder
          </a>
          <a
            href="https://github.com/Hiro420/StellaSoraData"
            target="_blank"
            rel="noopener noreferrer"
            className="shell-footer-link"
          >
            StellaSoraData
          </a>
        </nav>
      </div>
    </footer>
  );
}
