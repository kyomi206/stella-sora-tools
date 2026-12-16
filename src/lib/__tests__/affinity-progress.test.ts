import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateAffinityReq, getAffinityProgress } from '../../data/affinity.ts';
import { getFavoriteGiftTopUp, getGiftEffectiveExp, STELLA_SORA_GIFTS } from '../../data/gifts.ts';

test('does not round to 100 before the target is met', () => {
  const amber = 103;
  const { neededExp } = calculateAffinityReq(1, 0, 20);
  const sweetIceFurry = STELLA_SORA_GIFTS.find(({ name }) => name === 'Sweet Ice Furry')!;
  const cardCapturer = STELLA_SORA_GIFTS.find(({ name }) => name === 'Card Capturer')!;
  const providedExp = 16 * getGiftEffectiveExp(sweetIceFurry, amber)
    + 4 * getGiftEffectiveExp(cardCapturer, amber);
  assert.equal(neededExp - providedExp, 100);
  assert.equal(getAffinityProgress(providedExp, neededExp), 99);
  assert.equal(getAffinityProgress(33000, 33000), 100);
  assert.equal(getAffinityProgress(35000, 33000), 100);
  assert.equal(getAffinityProgress(0, 0), 100);
});

test('counts EXP already earned within the current level', () => {
  assert.equal(calculateAffinityReq(1, 50, 20).neededExp, 32950);
});

test('tops up a small EXP gap with a small favorite instead of a large gift', () => {
  assert.deepEqual(getFavoriteGiftTopUp(103, 100), { 'card-capturer': 1 });
});

test('fills the target with the fewest favorite gifts, using a smaller gift for the tail', () => {
  assert.deepEqual(getFavoriteGiftTopUp(103, 33000), { 'ultra-precision-photo-capturer': 11 });
  assert.deepEqual(getFavoriteGiftTopUp(103, 33500), {
    'ultra-precision-photo-capturer': 11,
    'reflective-photo-capturer': 1,
  });
});

test('adds nothing when the target is already met or the Trekker has no favorites', () => {
  assert.deepEqual(getFavoriteGiftTopUp(103, 0), {});
  assert.deepEqual(getFavoriteGiftTopUp(-1, 100), {});
});
