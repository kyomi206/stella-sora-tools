import assert from 'node:assert/strict';
import test from 'node:test';
import characters from '../../data/characters.json' with { type: 'json' };
import { matchesTrekkerName } from '../trekker-search.ts';

test('finds Kaede by any localized name already in the roster', () => {
  const kaede = Object.values(characters).find(({ name }) => name.EN === 'Kaede')!;
  assert.ok(kaede);
  for (const query of ['  KAEDE ', 'カエデ', '枫', '楓', '카에데', 'Ｋａｅｄｅ', '  ']) {
    assert.equal(matchesTrekkerName(kaede.name, query), true, query);
  }
  assert.equal(matchesTrekkerName(kaede.name, 'Amber'), false);
});
