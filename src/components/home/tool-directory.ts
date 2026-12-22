import { Calendar, Calculator, Disc, Heart, Layers, Swords, Users } from 'lucide-react';

export const HOME_TOOL_GROUPS = [
  { title: 'Squad & planning', id: 'planning', tools: [
    { title: 'Preset Visualizer', href: '/builder', icon: Swords, description: 'Arrange your squad and share a preset.' },
    { title: 'Community Builds', href: '/builds', icon: Layers, description: 'Explore squads and guides from other players.' },
    { title: 'Resource Calculator', href: '/calculator', icon: Calculator, description: 'Count Dorra and materials for upgrades.' },
    { title: 'Affinity Calculator', href: '/bond', icon: Heart, description: 'Plan gifts for your next Heartlink level.' },
  ] },
  { title: 'Game reference', id: 'reference', tools: [
    { title: 'Events Roadmap', href: '/roadmap', icon: Calendar, description: 'Check banners, events, and Boss Blitz dates.' },
    { title: 'Trekker Encyclopedia', href: '/trekkers', icon: Users, description: 'Look up skills, potentials, and favorite gifts.' },
    { title: 'Runic Disc Encyclopedia', navLabel: 'Runic Discs', href: '/discs', icon: Disc, description: 'Find discs by element, melody, or musical note.' },
  ] },
] as const;
