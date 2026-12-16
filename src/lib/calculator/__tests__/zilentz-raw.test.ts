import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildCharacterStats, calculateAbilityDamage, createEmptyStatBlock } from '../damage-engine.ts';

// ZiLenTz, Firenze/Otoha B1, 2026-12-14 snapshot. Keep this test offline.
// https://docs.google.com/spreadsheets/d/17yCFRpsO7qG3HN5Lol_foPpL8QSOGn0VejA_iJsq4vc/edit#gid=1754589053&range=A179:BA191
// K28:N40 = gear, AP10:AP53 = pre-combat stats, AD:BA = per-action inputs.
// F:H are independent reference outputs, not inputs to the calculation.
const rows = [
  // Row, action, type, motion value %, expected, non-crit, crit (one hit each)
  [186, 'AA1', 'Auto Attack', 88, 89_812, 79_820, 125_238],
  [189, 'Main Skill', 'Skill', 370, 6_806_674, 5_615_581, 9_653_184],
  [190, 'Step Kicking', 'Skill', 185, 3_403_337, 2_807_791, 4_826_592],
  [191, 'Main Skill minion', 'Minion', 137.4, 367_684, 326_778, 512_715],
] as const;

describe('ZiLenTz Firenze/Otoha B1 raw damage', () => {
  for (const [row, name, damageType, motionValuePct, expected, nonCrit, crit] of rows) {
    it(`matches F${row}:H${row} for ${name}`, () => {
      const bonuses = createEmptyStatBlock();
      // AP11 includes the base 100% and C13's 24% affinity, added by the engine.
      bonuses.atkPctPerma = 207.9 - 100 - 24;
      bonuses.critRatePct = 22 - 5;
      bonuses.critDmgPct = 156.9 - 150;
      bonuses.typeCritRatePct.Skill = 7.5;
      bonuses.typeCritDmgPct.Skill = 15;
      bonuses.elementDmgPct = 384.9 - 100;
      bonuses.typeDmgPct['Auto Attack'] = 12;
      bonuses.typeDmgPct.Skill = 168.5;
      bonuses.typeDmgPct.Minion = 10;
      bonuses.typeTakenPct.Skill = 30;
      bonuses.typeTakenPct.Minion = 10;
      bonuses.defReduction = 100;
      bonuses.resPen = 110;

      // AA1 precedes these buffs. The minion shares the debuffs but must not
      // inherit the Trekker-only ATK bonuses active during the main skill.
      if (damageType !== 'Auto Attack') {
        bonuses.atkPct = 60 + 126; // J189, O189
        bonuses.typeDmgPct.Skill += 45; // K189
        bonuses.elementTakenPct = 26.7 + 45 + 71; // L, N, P
      }

      const stats = buildCharacterStats({
        characterBaseAtk: 7_542,
        affinityLevel: 30,
        recordLevel: 31,
        squadDiscBaseAtk: 1_586 + 936 + 1_492 + 1_492 + 1_492 + 889,
        element: 'Umbra',
        bonuses,
      });
      const result = calculateAbilityDamage(
        stats,
        { name, damageType, motionValuePct, hits: 1, casts: 1, scalingStat: 'ATK' },
        { def: 500, res: 250, resilienceBroken: false }
      );

      assert.equal(stats.baseAtk, 19_429);
      assert.equal(Math.round(result.effectiveStat), damageType === 'Skill' ? 76_531 : 40_393);
      assert.equal(result.expectedDamage, expected, `F${row}: average damage`);
      assert.equal(result.nonCritDamage, nonCrit, `G${row}: non-crit damage`);
      assert.equal(result.critDamage, crit, `H${row}: critical damage`);
    });
  }
});
