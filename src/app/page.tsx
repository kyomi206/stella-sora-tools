import type { Metadata } from 'next';
import { ToolsGrid } from '@/components/home/tools-grid';
import { TrekkerSpotlight } from '@/components/home/trekker-spotlight';
import { ResetTimer } from '@/components/home/reset-timer';
import { SquadAction } from '@/components/home/squad-action';
import { BastelinaLive2D } from '@/components/home/bastelina-live2d';
import { JsonLd } from '@/components/seo/json-ld';
import '@/components/home/home-layout.css';
import {
  buildPageMetadata,
  SITE_ALTERNATE_NAMES,
  SITE_NAME,
  SITE_REPO_URL,
  toAbsoluteUrl,
} from '@/lib/seo';

const HOME_DESCRIPTION =
  'KiyoStella is a Stella Sora web companion with Community Builds, a Squad & Preset Visualizer, Affinity Gift Calculator, Resource Calculator, Events Roadmap, Trekker Encyclopedia, and Runic Disc Encyclopedia.';

export const metadata: Metadata = buildPageMetadata({
  title: 'Stella Sora Tools | kiyostella',
  absoluteTitle: true,
  description: HOME_DESCRIPTION,
  path: '/',
  keywords: [
    'Stella Sora',
    'KiyoStella',
    'Stella Sora Tools',
    'Stella Sora team builder',
    'Stella Sora affinity calculator',
    'Stella Sora resource calculator',
    'Stella Sora trekker database',
    'Stella Sora runic disc database',
    'Stella Sora events roadmap',
  ],
});

export default function HomePage() {
  const homeUrl = toAbsoluteUrl('/');
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        name: SITE_NAME,
        alternateName: [...SITE_ALTERNATE_NAMES],
        url: homeUrl,
        description: HOME_DESCRIPTION,
        inLanguage: 'en',
      },
      {
        '@type': 'Organization',
        name: SITE_NAME,
        alternateName: [...SITE_ALTERNATE_NAMES],
        url: homeUrl,
        logo: toAbsoluteUrl('/bastelina.png'),
        sameAs: [SITE_REPO_URL],
      },
    ],
  };

  return (
    <div className="sstt-home">
      <JsonLd data={jsonLd} />
      <div className="sstt-home-content">
        <article className="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-4 sm:gap-6 sm:px-6 sm:py-7">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Stella Sora Tools
          </h1>

          <section
            aria-label="Daily briefing"
            className="grid overflow-hidden rounded-2xl border border-border bg-surface-card sm:grid-cols-2 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_auto]"
          >
            <TrekkerSpotlight />
            <ResetTimer />
            <SquadAction />
          </section>

          <section className="flex flex-col gap-1 sm:gap-2 lg:gap-4">
            <h2 id="tools-heading" className="text-lg font-semibold tracking-tight sm:text-xl">
              Tools & Calculators
            </h2>
            <nav className="sstt-home-tools" aria-labelledby="tools-heading">
              <ToolsGrid />
            </nav>
          </section>
        </article>
      </div>
      <BastelinaLive2D />
    </div>
  );
}
