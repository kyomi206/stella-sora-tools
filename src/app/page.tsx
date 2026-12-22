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
      <article className="home-index">
        <header className="home-heading">
          <h1>Stella Sora Tools</h1>
          <SquadAction />
        </header>

        <nav className="sstt-home-tools" aria-label="Tools & Calculators">
          <ToolsGrid />
        </nav>

        <section className="home-brief" aria-labelledby="brief-heading">
          <h2 id="brief-heading" className="home-section-title">Daily briefing</h2>
          <div className="home-brief-sheet kit-panel">
            <ResetTimer />
            <TrekkerSpotlight />
          </div>
        </section>
      </article>
      <BastelinaLive2D />
    </div>
  );
}
