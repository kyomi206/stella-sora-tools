import assert from 'node:assert/strict';
import test from 'node:test';
import { getRoadmapPopupSchedule } from '../popup.ts';

test('popup uses the selected time zone and shows the full event duration', () => {
  const item = { category: 'events' as const, startDate: '2026-01-05T02:00:00Z', endDate: '2026-01-19T01:59:59Z' };
  assert.equal(getRoadmapPopupSchedule(item, 'local', 'Asia/Bangkok'), 'Jan 5, 09:00 – Jan 19, 08:59 GMT+7 (14 days)');
  assert.equal(getRoadmapPopupSchedule(item, 'server'), 'Jan 4, 19:00 – Jan 18, 18:59 GMT-7 (14 days)');
});

test('popup uses one time for story releases and preserves both offsets across DST', () => {
  const item = { category: 'mainStory' as const, startDate: '2026-01-05T02:00:00Z', endDate: '2026-01-19T01:59:59Z' };
  assert.equal(getRoadmapPopupSchedule(item, 'local', 'Asia/Bangkok'), 'Jan 5, 09:00 GMT+7');
  assert.equal(getRoadmapPopupSchedule({
    category: 'events', startDate: '2026-03-07T18:00:00Z', endDate: '2026-03-09T18:00:00Z',
  }, 'local', 'America/New_York'), 'Mar 7, 13:00 GMT-5 – Mar 9, 14:00 GMT-4 (2 days)');
});
