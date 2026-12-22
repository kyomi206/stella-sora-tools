import test from 'node:test';
import assert from 'node:assert';
import { getMergedRoadmapItems, getDataminedUnreleasedTrekkers } from '../data-loader.ts';

test('getMergedRoadmapItems combines datamined banners with static roadmap items', () => {
  const allItems = getMergedRoadmapItems();
  assert.ok(allItems.length > 30, `Should load all merged roadmap items, got ${allItems.length}`);

  const categories = new Set(allItems.map((i) => i.category));
  assert.ok(categories.has('banners'), 'Must contain banners');
  assert.ok(categories.has('events'), 'Must contain events');
  assert.ok(categories.has('bossBlitz'), 'Must contain bossBlitz');
  assert.ok(categories.has('cataclysm'), 'Must contain cataclysm');

  // Verify Version 2.1 schedule entries & Boss Blitz enrichment are loaded
  const byId = new Map(allItems.map((i) => [i.id, i]));
  const blitzS13 = byId.get('blitz-s13-nov26');
  assert.ok(blitzS13, 'Must include Boss Blitz Season 13');
  assert.ok(blitzS13.mechanics && blitzS13.mechanics.length > 0, 'Boss Blitz S13 should be enriched with datamined mechanics');
  const blitzS14 = byId.get('blitz-s14-dec26');
  assert.ok(blitzS14, 'Must include Boss Blitz Season 14');
  assert.ok(blitzS14.mechanics && blitzS14.mechanics.length > 0, 'Boss Blitz S14 should be enriched with datamined mechanics');
  assert.ok(byId.has('event-map-uncharted-nov26'), 'Must include Version 2.1 flagship event');
  assert.ok(byId.has('event-joint-drill-s8-nov26'), 'Must include Joint Drill Season 8');
  assert.ok(byId.has('story-sp2-reunion-dawn-part2-nov26'), 'Must include Special Chapter Second Half');
  assert.ok(byId.has('cataclysm-p18-nov26'), 'Must include Cataclysm Survivor Phase 18');
  assert.ok(byId.has('banner-gacha-10121'), 'Must include Kaede Version 2.2 recruitment banner');
  assert.ok(byId.has('event-riot-of-blooms-dec26'), 'Must include Version 2.2 flagship event');
  assert.ok(byId.has('event-summit-gala-tour-s1-dec26'), 'Must include Summit Gala Tour Season 1');
  assert.ok(byId.has('cataclysm-p19-dec26'), 'Must include Cataclysm Survivor Phase 19');

  // Verify chronological ordering
  for (let i = 1; i < allItems.length; i++) {
    const prev = new Date(allItems[i - 1].startDate).getTime();
    const curr = new Date(allItems[i].startDate).getTime();
    assert.ok(curr >= prev, `Items should be chronologically sorted: index ${i} (${allItems[i - 1].title} vs ${allItems[i].title})`);
  }
});

test('getDataminedUnreleasedTrekkers returns unreleased character list', () => {
  const unreleased = getDataminedUnreleasedTrekkers();
  assert.ok(Array.isArray(unreleased));
  assert.ok(unreleased.length > 0);
  assert.ok(unreleased.every((u) => u.displayName.startsWith('Upcoming Trekker')));
});

test('Version 2.2 keeps event play, reward exchange and recruitment deadlines separate', () => {
  const items = new Map(getMergedRoadmapItems().map((item) => [item.id, item]));
  const get = (id: string) => {
    const item = items.get(id);
    assert.ok(item, id);
    return item;
  };
  const activeAt = (id: string, timestamp: string) => {
    const item = get(id);
    const now = Date.parse(timestamp);
    return Date.parse(item.startDate) <= now && now <= Date.parse(item.endDate);
  };

  // Dec 18, 03:00 UTC+07: the playable event ends as Urgent Bounty starts.
  const reset = '2026-12-18T03:00:00+07:00';
  assert.equal(activeAt('event-riot-of-blooms-dec26', '2026-12-18T02:59:59+07:00'), true);
  assert.equal(activeAt('event-riot-of-blooms-dec26', reset), false);
  assert.equal(activeAt('event-urgent-bounty-dec26', reset), true);
  assert.equal(activeAt('event-sweetness-brewing-shop-dec26', reset), true);
  assert.equal(activeAt('banner-gacha-11114', reset), true);
  assert.equal(activeAt('banner-gacha-11114', '2026-12-18T10:00:00+07:00'), false);

  for (const id of ['event-sweetness-brewing-shop-dec26', 'banner-gacha-10121', 'banner-gacha-20121']) {
    assert.equal(activeAt(id, '2026-12-22T09:59:59+07:00'), true);
    assert.equal(activeAt(id, '2026-12-22T10:00:00+07:00'), false);
  }
});

test('December 2026 Global data separates Shadow Siege, Boss Blitz, celebration missions and bonus trials', () => {
  const items = new Map(getMergedRoadmapItems().map((item) => [item.id, item]));
  const siege = items.get('event-shadow-siege-s7-dec26')!;
  assert.equal(Date.parse(siege.startDate), Date.parse('2026-12-01T04:00:00+08:00'));
  assert.equal(Date.parse(siege.endDate), Date.parse('2027-01-01T03:59:59+08:00'));
  assert.match(siege.subtitle!, /Whirling Thunder Claw, Fluffy Knight of Order, Blazing Space Walker/);
  const blitz = items.get('blitz-s14-dec26')!;
  assert.deepEqual(blitz.mechanics?.map((m) => m.name), [
    'Bounty: Sealing Tower of Sand', 'Sinbane Bulwark', 'Bounty: Pearl Cascade', 'Fused Wick Rupture',
  ]);
  assert.equal(Date.parse(blitz.endDate), Date.parse('2027-01-01T03:00:00+08:00'));
  assert.equal(Date.parse(items.get('event-chaton-rerun-dec26')!.endDate), Date.parse('2026-12-18T10:59:59+08:00'));
  assert.match(items.get('event-urgent-bounty-dec26')!.description!, /Skill Trials and Emblem Trials share a daily allowance of 8/);
});

test('2.3 EN window keeps the festival playable cutoff separate from exchange and featured reruns', () => {
  const data = new Map(getMergedRoadmapItems().map(i => [i.id, i]));
  const play = data.get('event-snowy-night-duel-dec26')!;
  const shop = data.get('event-snowy-night-duel-shop-dec26')!;
  assert.equal(Date.parse(play.endDate), Date.parse('2027-01-05T03:00:00+07:00') - 1000);
  assert.equal(Date.parse(shop.endDate), Date.parse('2027-01-12T10:00:00+07:00') - 1000);
  assert.equal(Date.parse(data.get('event-cookie-house-dec26')!.endDate), Date.parse(play.endDate));
  assert.equal(data.get('banner-gacha-10166')!.rateUp5Star?.length, 2);
  assert.match(data.get('banner-gacha-10166')!.title, /Snowish Nazuna.*Snowish Laru/);
  assert.match(data.get('banner-gacha-20166')!.title, /Starlight in My Palm.*Snowy Night Surprise/);
  assert.equal(data.get('event-shadow-siege-s8-jan27')!.startDate, '2027-01-01T04:00:00+08:00');
  assert.match(data.get('event-shadow-siege-s8-jan27')!.subtitle!, /Gale Owl, Ablaze Hunter, Oppressor of Torrents/);
  assert.match(data.get('cataclysm-p20-dec26')!.description!, /Ventus and Terra/);
});
