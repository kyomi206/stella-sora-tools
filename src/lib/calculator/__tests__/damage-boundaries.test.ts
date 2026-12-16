import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCharacterStats,
  calculateAbilityDamage,
  calculateDefAmend,
  createEmptyStatBlock,
} from '../damage-engine.ts';
import { computePenCurve } from '../sensitivity-engine.ts';

test('exposes the effective crit rate used in each row, not the roster-wide stat', () => {
  const bonuses = createEmptyStatBlock();
  bonuses.critRatePct = 17;
  bonuses.critDmgPct = 6.9;
  bonuses.typeCritRatePct.Skill = 7.5;
  bonuses.typeCritDmgPct.Skill = 15;
  bonuses.typeCritRatePct.Ultimate = 120;
  const stats = buildCharacterStats({
    characterBaseAtk: 1000, affinityLevel: 0, recordLevel: 0, squadDiscBaseAtk: 0,
    element: 'Umbra', bonuses,
  });
  const calc = (damageType: 'Skill' | 'Auto Attack' | 'Ultimate') => calculateAbilityDamage(
    stats, { name: 'Hit', damageType, motionValuePct: 100, hits: 1, casts: 1 },
    { def: 0, res: 0, resilienceBroken: false }
  );
  assert.equal(calc('Skill').critRatePct, 29.5);
  assert.equal((calc('Skill').critMult * 100).toFixed(1), '171.9');
  assert.equal(calc('Auto Attack').critRatePct, 22);
  assert.equal(calc('Ultimate').critRatePct, 100);
});

test('DEF stays finite and non-negative at unsupported extremes while preserving normal over-penetration', () => {
  assert.equal(calculateDefAmend(500, 100).defAmend, 1 - 400 * 40 / (400 * 32 + 24000));
  assert.ok(calculateDefAmend(0, 100).defAmend > 1);
  for (const [def, pen] of [[500, 1250], [500, 2000], [9000, 0], [Infinity, Infinity]]) {
    const result = calculateDefAmend(def, 0, pen);
    assert.ok(Number.isFinite(result.defAmend) && result.defAmend >= 0);
    assert.ok(Number.isFinite(result.effectiveDef));
    assert.equal(result.unsupported, true);
  }
});

test('PEN curve keeps the standard brackets but bounds work for extreme ranges and invalid steps', () => {
  const normal = computePenCurve(2000);
  assert.equal(normal.length, 211);
  assert.equal(normal[11].pen, 110);
  assert.equal(normal[11].gainPct.toFixed(1), '151.5');
  for (const [maxPen, step] of [[50000, 1], [1000, 0], [1000, -1], [Infinity, 10], [500, 0.0001]]) {
    const curve = computePenCurve(2000, 0, 0, maxPen, step);
    assert.ok(curve.length > 0 && curve.length <= 501);
    assert.ok(curve.every(point => Object.values(point).every(Number.isFinite)));
  }
});
