import type { Metadata } from 'next';
import { RoadmapTimeline } from '@/components/roadmap/roadmap-timeline';
import { JsonLd } from '@/components/seo/json-ld';
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  buildWebApplicationJsonLd,
} from '@/lib/seo';

const DESCRIPTION =
  'Track ongoing and upcoming Stella Sora recruitment banners, Runic Disc banners, Boss Blitz raids, main story events, and Cataclysm Survivor seasons on an interactive timeline.';

export const metadata: Metadata = buildPageMetadata({
  title: 'Events Roadmap',
  description: DESCRIPTION,
  path: '/roadmap',
  keywords: [
    'Stella Sora events roadmap',
    'Stella Sora banner schedule',
    'Stella Sora Boss Blitz',
    'Stella Sora upcoming banners',
  ],
});

export default function EventsRoadmapPage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      buildWebApplicationJsonLd(
        {
          name: 'KiyoStella Events Roadmap & Banner Schedule',
          description: DESCRIPTION,
          path: '/roadmap',
          featureList: [
            'Interactive Gantt timeline for Stella Sora character and Runic Disc banners',
            'Boss Blitz raid schedules and Cataclysm Survivor seasonal tracking',
            'Unreleased Trekker previews and banner duration countdowns',
          ],
        },
        { includeContext: false }
      ),
      buildBreadcrumbJsonLd(
        [
          { name: 'Home', path: '/' },
          { name: 'Events Roadmap', path: '/roadmap' },
        ],
        { includeContext: false }
      ),
    ],
  };

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-[104rem] flex-col gap-6 px-4 py-6 sm:px-6 md:gap-7 md:px-8 md:py-8">
      <JsonLd data={jsonLd} />
      {/* Page Header */}
      <div className="min-w-0">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-text">
            Events Roadmap
          </h1>
          <p className="max-w-[64ch] text-sm leading-relaxed text-text-muted">
            Find banner cutoffs, event dates, and story releases in the game schedule.
          </p>
        </div>
      </div>

      {/* Main Interactive Roadmap Timeline */}
      <RoadmapTimeline />

    </div>
  );
}
