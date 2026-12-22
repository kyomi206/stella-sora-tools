import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getDiscBySlugOrId, getExclusiveDiscForTrekker } from '../discs.ts';
import { getCharacterPotentials } from '../potentials.ts';
import { calculateTrekkerCosts } from '../calculator/resource-engine.ts';
import { getTalentTiers } from '../calculator/talent-emblem.ts';
import { STELLA_SORA_GIFTS, isGiftLovedBy, isGiftHatedBy } from '../../data/gifts.ts';
import combat from '../../data/character-combat.json' with { type: 'json' };
import unreleased from '../../data/datamined-unreleased.json' with { type: 'json' };

test('2.3 releases Snowish Nazuna across the catalog, gifts, potentials and upgrade bill', () => {
  assert.equal('166' in unreleased, false);
  assert.equal(combat[166].stats['90'].atk, 7542);
  assert.equal(combat[166].ultimate.energy, 200);
  assert.equal(getCharacterPotentials(166).length, 29);
  assert.equal(getExclusiveDiscForTrekker(166)?.discId, 214072);
  assert.equal(getDiscBySlugOrId('curtain-call')?.id, 214073);
  assert.equal(getDiscBySlugOrId('welcome-back')?.name, 'Welcome Home');
  assert.equal(getTalentTiers('166', 'Snowish Nazuna')[0][0].requiresSquadMarkElement, 'Ventus');
  const loved = STELLA_SORA_GIFTS.filter(gift => isGiftLovedBy(gift, 166));
  const disliked = STELLA_SORA_GIFTS.filter(gift => isGiftHatedBy(gift, 166));
  assert.deepEqual([...new Set(loved.map(g => g.family))].sort(), ['Dessert', 'Photo', 'Star']);
  assert.deepEqual([...new Set(disliked.map(g => g.family))], ['Astral']);
  assert.equal(loved.length, 9);
  assert.equal(disliked.length, 3);
  const skill = { current: 1, target: 1 };
  const bill = calculateTrekkerCosts({
    characterId: '166', startLevel: 1, targetLevel: 90,
    skills: { normal: skill, combat: skill, support: skill, ultimate: skill },
  });
  assert.equal(bill.breakthroughDorra, 2257900);
  assert.deepEqual(Object.fromEntries(bill.breakthroughItems.map(i => [i.name, i.count])), {
    'Faint Wick': 85, 'Lumen Essence': 315, 'Eternal Gloom Core': 100,
  });
});

test('2.3 Firenze changes cover the whole clone damage progression, not only descriptions', () => {
  assert.deepEqual(String(combat[110].normalAtk.params[5]).split('/').filter((_, i) => [0, 9, 12].includes(i)), ['86%', '240%', '292%']);
  assert.deepEqual(String(combat[110].skill.params[1]).split('/').filter((_, i) => [0, 9, 12].includes(i)), ['65%', '181%', '220%']);
  const stepKicking = getCharacterPotentials(110).find(p => p.id === 511001);
  assert.match(stepKicking?.descTemplate ?? '', /Super Armor/);
  assert.equal(String(stepKicking?.params[0]).split('/')[0], '85%');
});
