import test from 'node:test';
import assert from 'node:assert/strict';
import { formatRoadmapAgendaTime, getRoadmapAgenda, getRoadmapAgendaKind } from '../agenda.ts';
import { getMergedRoadmapItems } from '../data-loader.ts';
import type { RoadmapItem } from '../types.ts';

const book = (id: string, startDate: string, endDate: string, category: RoadmapItem['category'] = 'events'): RoadmapItem =>
  ({ id, title: id, startDate, endDate, category, colorTheme: 'blue' });

test('agenda sorts open deadlines and future starts independently without mutating filtered input', () => {
  const items = [
    book('later deadline', '2026-12-01T00:00Z', '2026-12-22T00:00Z'),
    book('later start', '2026-12-19T00:00Z', '2026-12-28T00:00Z'),
    book('already closed', '2026-12-01T00:00Z', '2026-12-16T23:59Z'),
    book('shorter deadline', '2026-12-01T00:00Z', '2026-12-18T00:00Z'),
    book('sooner start', '2026-12-18T00:00Z', '2026-12-29T00:00Z'),
    book('story already released', '2026-12-01T00:00Z', '2026-12-28T00:00Z', 'mainStory'),
    book('new chapter', '2026-12-18T01:00Z', '2026-12-29T00:00Z', 'mainStory'),
    book('invalid', 'not a date', '2026-12-29T00:00Z'),
    book('inverted', '2026-12-19T00:00Z', '2026-12-18T00:00Z'),
  ];

  const { ending, starting } = getRoadmapAgenda(items, Date.parse('2026-12-17T00:00Z'));
  assert.deepEqual(ending.map(({ id }) => id), ['shorter deadline', 'later deadline']);
  assert.deepEqual(starting.map(({ id }) => id), ['sooner start', 'new chapter', 'later start']);
  assert.equal(items[0].id, 'later deadline');
});

test('agenda distinguishes playable event from reward exchange across the real patch boundary', () => {
  const items = getMergedRoadmapItems().filter(({ id }) => [
    'event-riot-of-blooms-dec26', 'event-sweetness-brewing-shop-dec26', 'event-urgent-bounty-dec26',
  ].includes(id));
  const justBefore = getRoadmapAgenda(items, Date.parse('2026-12-18T02:59:59+07:00'));
  assert.deepEqual(justBefore.ending.map(getRoadmapAgendaKind), ['Playable event', 'Reward exchange']);
  assert.equal(justBefore.starting[0].title, 'Urgent Bounty');
  const atReset = getRoadmapAgenda(items, Date.parse('2026-12-18T03:00:00+07:00'));
  assert.deepEqual(atReset.ending.map(getRoadmapAgendaKind), ['Event', 'Reward exchange']);
  assert.deepEqual(atReset.starting, []);
});

test('roadmap date formatting preserves the instant across server and local day boundaries', () => {
  const date = '2026-12-17T20:00:00Z';
  assert.equal(formatRoadmapAgendaTime(date, 'server'), 'Thu, Dec 17, 2026, 13:00');
  assert.equal(formatRoadmapAgendaTime(date, 'local', 'Asia/Bangkok'), 'Fri, Dec 18, 2026, 03:00');
  assert.equal(formatRoadmapAgendaTime(date, 'local', 'Asia/Kolkata'), 'Fri, Dec 18, 2026, 01:30');
});

test('empty or invalid current clock yields no inferred schedule', () => {
  assert.deepEqual(getRoadmapAgenda([], NaN), { ending: [], starting: [] });
});

test('timeline keeps recruitment and Blitz above events, with playable above other events', async () => {
  const { ROADMAP_CATEGORIES } = await import('../../../data/roadmap.ts');
  assert.deepEqual(ROADMAP_CATEGORIES.map(c => c.key), ['banners', 'bossBlitz', 'playableEvents', 'events', 'mainStory', 'cataclysm']);
  const items = getMergedRoadmapItems();
  const byId = new Map(items.map(i => [i.id, i]));
  for (const suffix of ['ghost-ship-oct25', 'guild-sweet-guild-nov25', 'cookie-house-dec26', 'shadow-siege-s7-dec26', 'fatebound-deck-dec26', 'snowy-night-duel-dec26', 'finale-echoing-s9-jan27']) {
    assert.equal(byId.get('event-' + suffix)?.category, 'playableEvents', suffix);
  }
  for (const suffix of ['launch-ascent-oct25', 'harvest-nov25', 'urgent-bounty-dec26', 'snowish-showcase-dec26', 'snowy-night-duel-shop-dec26', 'best-records-jan27', 'donna-rerun-dec26']) {
    assert.equal(byId.get('event-' + suffix)?.category, 'events', suffix);
  }
  for (const item of items.filter(i => i.shopFor)) {
    assert.equal(item.category, 'events');
    assert.equal(byId.get(item.shopFor!)?.category, 'playableEvents');
  }
  assert.equal(byId.get('event-snowy-night-duel-dec26')?.headlineEvent, true);
  assert.equal(byId.get('event-riot-of-blooms-dec26')?.headlineEvent, true);
  assert.equal(byId.get('event-cookie-house-dec26')?.headlineEvent, undefined);
});

test('agenda stays chronological, using event and section priority only for simultaneous dates', () => {
  const start = '2026-12-21T00:00Z';
  const end = '2027-01-05T00:00Z';
  const items = [
    book('campaign', start, end),
    book('minigame', start, end, 'playableEvents'),
    { ...book('festival', start, end, 'playableEvents'), headlineEvent: true as const },
    book('recruitment', start, end, 'banners'),
    book('earlier campaign', '2026-12-20T12:00Z', '2027-01-04T12:00Z'),
  ];
  const expected = ['earlier campaign', 'recruitment', 'festival', 'minigame', 'campaign'];
  assert.deepEqual(getRoadmapAgenda(items, Date.parse('2026-12-20T00:00Z')).starting.map(i => i.id), expected);
  assert.deepEqual(getRoadmapAgenda(items, Date.parse('2026-12-22T00:00Z')).ending.map(i => i.id), expected);
});
