import Link from 'next/link';
import { Calendar, Calculator, ChevronRight, Disc, Heart, Layers, Swords, Users } from 'lucide-react';

const TOOLS = {
  builder: {
    title: 'Preset Visualizer', href: '/builder', icon: Swords,
    description: 'Visualize your presets. Create presets for yourself, or to share with other players.',
  },
  bond: {
    title: 'Affinity Calculator', href: '/bond', icon: Heart,
    description: 'Calculate the affinity level you can get from giving gifts to your trekkers.',
  },
  calculator: {
    title: 'Resource Calculator', href: '/calculator', icon: Calculator,
    description: 'Plan Dorra and materials for Trekker breakthroughs and skill upgrades.',
  },
  roadmap: {
    title: 'Events Roadmap', href: '/roadmap', icon: Calendar,
    description: 'Interactive timeline tracking character banners, Boss Blitz, events, and more.',
  },
  trekkers: {
    title: 'Trekker Encyclopedia', href: '/trekkers', icon: Users,
    description: "Browse every Trekker's combat role, skills, potentials, and affinity gifts.",
  },
  discs: {
    title: 'Runic Disc Encyclopedia', href: '/discs', icon: Disc,
    description: 'Browse all Runic Discs. Filter by element, tags, or Musical Notes and inspect Melody, Harmony, and Support skills.',
  },
  builds: {
    title: 'Community Builds & Guides', href: '/builds', icon: Layers,
    description: 'Browse community squad presets across all 6 elements with potential codes, F2P swaps, and investment math.',
  },
} as const;

const MOBILE_GROUPS = [
  {
    title: 'Squad & planning',
    rows: [
      { key: 'builder', description: 'Build and share a squad' },
      { key: 'builds', title: 'Community Builds', description: 'Player builds and guides' },
      { key: 'calculator', description: 'Dorra and upgrade materials' },
      { key: 'bond', description: 'Plan gifts and Heartlink levels' },
    ],
  },
  {
    title: 'Game reference',
    rows: [
      { key: 'roadmap', description: 'Banners, Boss Blitz, and events' },
      { key: 'trekkers', description: 'Roles, skills, and potentials' },
      { key: 'discs', title: 'Runic Discs', description: 'Melodies, Harmonies, and notes' },
    ],
  },
] as const satisfies readonly {
  title: string;
  rows: readonly { key: keyof typeof TOOLS; title?: string; description: string }[];
}[];

export function ToolsGrid() {
  return (
    <>
      <div className="hidden grid-cols-2 gap-4 lg:grid">
        {Object.entries(TOOLS).map(([key, { href, icon: Icon, title, description }]) => (
          <Link
            key={key}
            href={href}
            aria-labelledby={`desktop-tool-${key}`}
            aria-describedby={`desktop-tool-${key}-description`}
            className={`group block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${key === 'builds' ? 'col-span-2' : ''}`}
          >
            <div className="game-card celestial-card press-feedback flex h-full flex-col p-5 transition-colors duration-200 hover:border-border-hover">
              <div className="mb-2.5 flex items-center gap-2.5">
                <Icon className="size-4.5 shrink-0 text-slate-500 transition-colors group-hover:text-slate-900 dark:text-slate-400 dark:group-hover:text-white" aria-hidden="true" />
                <h3 id={`desktop-tool-${key}`} className="text-lg font-semibold text-slate-900 transition-colors group-hover:text-amber-800">
                  {title}
                </h3>
              </div>
              <p id={`desktop-tool-${key}-description`} className="text-sm leading-relaxed text-slate-600">{description}</p>
            </div>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-7 lg:hidden">
        {MOBILE_GROUPS.map((group) => (
          <section key={group.title} className="min-w-0">
            <h3 className="border-b border-border-hover px-1.5 py-2 text-xs font-semibold text-slate-700 sm:text-sm">
              {group.title}
            </h3>
            <ul className="divide-y divide-border">
              {group.rows.map((row) => {
                const { href, icon: Icon, title } = TOOLS[row.key];
                const label = 'title' in row ? row.title : title;
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      aria-label={label}
                      aria-describedby={`home-tool-${row.key}`}
                      className="group flex min-h-11 items-center gap-1.5 rounded-sm px-1.5 py-1.5 transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-amber-500 sm:gap-2.5"
                    >
                      <Icon className="hidden size-4 shrink-0 text-slate-600 min-[360px]:block" aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold leading-snug group-hover:underline group-focus-visible:underline">{label}</span>
                        <span id={`home-tool-${row.key}`} hidden>{row.description}</span>
                      </span>
                      <ChevronRight aria-hidden="true" className="hidden size-4 shrink-0 text-slate-600 sm:block" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
