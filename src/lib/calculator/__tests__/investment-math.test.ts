import assert from 'node:assert/strict';
import { test } from 'node:test';
import characters from '../../../data/characters.json' with { type: 'json' };
import combat from '../../../data/character-combat.json' with { type: 'json' };
import discs from '../../../data/discs.json' with { type: 'json' };
import type { SSCharacter, SSDisc } from '../../../types/index.ts';
import { createEmptyAdvancedBuild } from '../../utils.ts';
import {
  buildDiscRankingContext,
  buildFighters,
  computeEstimatedDiscRankings,
  DEFAULT_DISC_RANKING_ASSUMPTIONS,
  evaluateTeamLoadout,
  getEffectiveNotes,
  resolvePotentialProfile,
  type DiscRankingAssumptions,
  type DiscRankingContext,
} from '../disc-rankings.ts';
import { computeEstimatedTalentRankings } from '../potential-emblem-rankings.ts';
import type { CharacterCombatEntry } from '../fighter-calc.ts';

function amberContext(
  level = 6,
  targetNotes: DiscRankingContext['targetNotes'] = {},
  { auto = false, supportId = 214001 } = {},
) {
  const build = createEmptyAdvancedBuild();
  build.slots.vanguard = {
    characterId: 103,
    potentials: [{ id: 510305, rarity: 2, level }],
  };
  build.mainDiscs[0] = { discId: 214017, level: 90, crescendo: 1 };
  build.supportDiscs[0] = { discId: supportId, level: 90, crescendo: 1, phase: 8 };
  return buildDiscRankingContext({
    id: 'amber-investment-control',
    title: 'Amber',
    element: 'Ignis',
    archetype: 'Draft Squad',
    advData: { ...build, targetNotes },
    allDiscIds: [214017, supportId],
    combatRotation: auto ? null : {
      version: 1,
      slots: { vanguard: [{
        id: 'test-aa', name: 'Audit Hit', source: 'custom', damageType: 'Auto Attack',
        scalingStat: 'ATK', motionValuePct: 100, hits: 1, casts: 2,
      }] },
    },
  }, characters as unknown as Record<string, SSCharacter>,
  combat as unknown as Record<string, CharacterCombatEntry>,
  discs as unknown as Record<string, SSDisc>);
}

function raw(ctx: DiscRankingContext, overrides: Partial<DiscRankingAssumptions> = {}) {
  ctx = resolvePotentialProfile(ctx, overrides.potentialLevelMode ?? 'preset');
  const result = evaluateTeamLoadout(
    ctx, ctx.candidateDiscs, buildFighters(ctx), ctx.roster, ctx.mainDiscs, ctx.supportDiscs,
    { ...DEFAULT_DISC_RANKING_ASSUMPTIONS, ...overrides },
  );
  return result.totalExpected;
}

test('Investment Math inherits displayed starter notes for missing target values only', () => {
  const automatic = amberContext();
  const explicit = amberContext(6, { 'Melody of Ignis': 11, 'Melody of Luck': 3 });
  assert.equal(raw(automatic, { notesMode: 'target' }), 62153);
  assert.equal(raw(automatic, { notesMode: 'target' }), raw(explicit, { notesMode: 'target' }));
  assert.equal(raw(automatic, { notesMode: 'lv1-harmony' }), 64018);
  assert.equal(raw(automatic, { notesMode: 'lv1-harmony' }), raw(explicit, { notesMode: 'lv1-harmony' }));
  assert.equal(raw(automatic, { notesMode: 'starting' }), 62153);
  const auto = { auto: true, supportId: 213004 }; // Twin Moon Mischief: Focus 4 and Skill 5
  const inheritedProfile = amberContext(6, {}, auto).profile;
  assert.deepEqual(inheritedProfile,
    amberContext(6, { 'Melody of Focus': 4, 'Melody of Skill': 5 }, auto).profile);
  assert.notDeepEqual(inheritedProfile,
    amberContext(6, { 'Melody of Focus': 0, 'Melody of Skill': 0 }, auto).profile);

  const overridden = amberContext(6, { 'Melody of Ignis': 0 });
  const target = getEffectiveNotes('target', overridden.supportDiscs, overridden);
  const starting = getEffectiveNotes('starting', overridden.supportDiscs, overridden);
  assert.equal(target['Melody of Ignis'], 0);
  assert.equal(target['Melody of Luck'], 3);
  assert.equal(starting['Melody of Ignis'], 11);
  const withoutSupport = overridden.supportDiscs.map((s) => ({ ...s, discId: null }));
  const hypothetical = getEffectiveNotes('target', withoutSupport, overridden);
  assert.equal(hypothetical['Melody of Luck'], 0);
  assert.equal(hypothetical['Melody of Ignis'], 0);
});

test('Investment Math does not evaluate a Main candidate already locked in Support', () => {
  const ctx = amberContext();
  for (const compareBaseline of ['empty', 'slot-0'] as const) {
    const { main, support } = computeEstimatedDiscRankings(ctx, { compareBaseline });
    assert.ok(!main.some(row => row.discId === 214001));
    assert.ok(!support.some(row => row.discId === 214017));
    assert.ok(main.some(row => row.discId === 214017 && row.dupe === 'C1' && row.isBaseline));
    assert.ok(support.some(row => row.discId === 214001 && row.dupe === 'C1' && row.isBaseline));
  }
});

test('Investment Math Uniform Lv 6 matches the same controlled Lv 6 loadout in disc rankings', () => {
  const lv1 = amberContext(1);
  const lv6 = amberContext(6);
  assert.notEqual(raw(lv1), raw(lv6));
  assert.equal(raw(lv1, { potentialLevelMode: 'lv6' }), 64018);
  assert.equal(raw(lv1, { potentialLevelMode: 'lv6' }), raw(lv6));
  const defaultRows = computeEstimatedDiscRankings(lv6);
  const uniformRows = computeEstimatedDiscRankings(lv1, { potentialLevelMode: 'lv6' });
  assert.deepEqual(uniformRows, defaultRows);
  assert.notDeepEqual(computeEstimatedDiscRankings(lv1), defaultRows);
});

test('Uniform Lv 6 also uses the Lv 6 Auto profile without changing the stored preset', () => {
  const lv1 = amberContext(1, {}, { auto: true });
  const lv6 = amberContext(6, {}, { auto: true });
  const uniform = { ...DEFAULT_DISC_RANKING_ASSUMPTIONS, potentialLevelMode: 'lv6' } as const;
  assert.notDeepEqual(lv1.profile, lv6.profile);
  assert.deepEqual(resolvePotentialProfile(lv1, 'lv6').profile, lv6.profile);
  assert.equal(raw(lv1, uniform), 2799773);
  assert.equal(raw(lv1, uniform), raw(lv6));
  assert.deepEqual(computeEstimatedDiscRankings(lv1, uniform), computeEstimatedDiscRankings(lv6));
  assert.deepEqual(computeEstimatedTalentRankings(lv1, uniform),
    computeEstimatedTalentRankings(lv6, DEFAULT_DISC_RANKING_ASSUMPTIONS));
  assert.equal(resolvePotentialProfile(lv1, 'preset'), lv1);
});
