import assert from 'node:assert/strict';
import test from 'node:test';
import { getMergedRoadmapItems } from '../data-loader.ts';
import { getRoadmapSearchResults, getRoadmapRangeEnd } from '../timeline.ts';

test('lists old banners by date, independently of the visible timeline', () => {
  const results = getRoadmapSearchResults(getMergedRoadmapItems(), '  Blades Beneath ');
  assert.deepEqual(results.map(({ startDate }) => startDate.slice(0, 10)), ['2025-10-20', '2026-04-30']);
  assert.deepEqual(getRoadmapSearchResults(getMergedRoadmapItems(), 'definitely not a banner'), []);
});

test('extends range past today and the last announced event', () => {
  const now = Date.parse('2027-01-22T00:00:00Z');
  assert.ok(getRoadmapRangeEnd(now, null) >= Date.parse('2027-02-21T00:00:00Z'));
  const futureEnd = Date.parse('2027-08-05T00:00:00Z');
  assert.ok(getRoadmapRangeEnd(now, futureEnd) >= futureEnd);
});
