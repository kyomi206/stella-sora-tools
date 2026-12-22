import assert from 'node:assert/strict';
import test from 'node:test';
import { getMergedRoadmapItems } from '../data-loader.ts';
import { buildRoadmapTimelineEntries, getRoadmapTargetHref } from '../timeline-presentation.ts';

const data = getMergedRoadmapItems();
const kaede = data.find((item) => item.id === 'banner-gacha-10121')!;
const labor = data.find((item) => item.id === 'banner-gacha-20121')!;
const chaton = data.find((item) => item.id === 'banner-gacha-11114')!;
const cats = data.find((item) => item.id === 'banner-gacha-21114')!;
const play = data.find((item) => item.id === 'event-riot-of-blooms-dec26')!;
const shop = data.find((item) => item.id === 'event-sweetness-brewing-shop-dec26')!;

test('pairs Kaede and Chaton only with their companion Disc banners', () => {
  const entries = buildRoadmapTimelineEntries([labor, chaton, cats, kaede]);
  assert.equal(entries.length, 2);
  assert.equal(entries.find(({ item }) => item.id === kaede.id)?.companion?.id, labor.id);
  assert.equal(entries.find(({ item }) => item.id === chaton.id)?.companion?.id, cats.id);
});

test('a coincident but unrelated Disc banner stays separate', () => {
  const coincident = { ...cats, startDate: kaede.startDate, endDate: kaede.endDate };
  const entries = buildRoadmapTimelineEntries([kaede, coincident]);
  assert.equal(entries.length, 2);
  assert.equal(entries[0].companion, undefined);
});

test('a signature Disc with a different cutoff stays separate', () => {
  const earlier = { ...labor, endDate: '2026-12-20T10:59:59+08:00' };
  assert.equal(buildRoadmapTimelineEntries([kaede, earlier]).length, 2);
});

test('a filtered-out partner is never added back into the timeline', () => {
  assert.deepEqual(buildRoadmapTimelineEntries([labor]), [{ item: labor, endDate: labor.endDate }]);
});

test('Sweetness Brewing preserves the earlier gameplay cutoff and later shop cutoff', () => {
  const entries = buildRoadmapTimelineEntries([shop, play]);
  assert.equal(entries.length, 1);
  assert.equal(entries[0].item.endDate, '2026-12-17T12:59:59-07:00');
  assert.equal(entries[0].shop?.endDate, '2026-12-21T19:59:59-07:00');
  assert.equal(entries[0].endDate, '2026-12-17T12:59:59-07:00');
});

test('a shop-only search jumps to the play bar without extending it', () => {
  assert.deepEqual(buildRoadmapTimelineEntries([shop], data), [{ item: play, shop, endDate: play.endDate }]);
  assert.deepEqual(buildRoadmapTimelineEntries([shop]), []);
});

test('featured entries link to the existing character, Disc and official shop pages', () => {
  assert.equal(getRoadmapTargetHref(kaede), '/trekkers/Kaede');
  assert.equal(getRoadmapTargetHref(labor), '/discs/labor-of-love');
  assert.equal(getRoadmapTargetHref(chaton), '/trekkers/Chaton');
  assert.equal(getRoadmapTargetHref(cats), '/discs/the-cat-s-treasure');
  assert.equal(getRoadmapTargetHref(shop), 'https://stellasora.global/news/5293');
});

test('missing encyclopedia entries never generate links to nonexistent pages', () => {
  assert.equal(getRoadmapTargetHref({ ...kaede, characterId: 999999 }), undefined);
  assert.equal(getRoadmapTargetHref({ ...labor, discId: 999999 }), undefined);
});

test('the Snowy Night exchange has no separate bar or extension past the playable deadline', () => {
  const festival = data.find(i => i.id === 'event-snowy-night-duel-dec26')!;
  const exchange = data.find(i => i.id === 'event-snowy-night-duel-shop-dec26')!;
  for (const selection of [[festival, exchange], [exchange]]) {
    const entries = buildRoadmapTimelineEntries(selection, data);
    assert.deepEqual(entries.map(e => [e.item.id, e.endDate, e.shop?.id]), [[festival.id, festival.endDate, exchange.id]]);
  }
});
