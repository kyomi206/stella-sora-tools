// Run against a local dev server: node scripts/check-advanced-math.mjs http://127.0.0.1:3000
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import {
  ACTIVE_DRAFT_STORAGE_KEY,
  SAVED_PRESETS_STORAGE_KEY,
  upsertSavedPreset,
} from '../src/lib/saved-presets.ts';
import { compressAdvancedBuild, createEmptyAdvancedBuild } from '../src/lib/utils.ts';

const base = new URL(process.argv[2] ?? 'http://127.0.0.1:3000');
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname), 'Use a local preview');

const viewport = process.argv.includes('--desktop') ? { width: 1440, height: 900 } : { width: 390, height: 844 };
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport, reducedMotion: 'reduce' });
  page.setDefaultTimeout(30_000);
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== base.origin || url.pathname.startsWith('/_vercel/')) return route.abort();
    if (url.pathname.startsWith('/api/')) return route.fulfill({ json: {} });
    return route.continue();
  });
  const go = path => page.goto(new URL(path, base).href, { waitUntil: 'domcontentloaded' });
  const openMath = page.getByRole('link', { name: 'Investment Math', exact: true });
  const backToBuild = page.getByRole('link', { name: 'Back to Build', exact: true });
  const name = page.getByRole('textbox', { name: 'Advanced preset name' });
  const auto = page.getByRole('button', { name: 'Auto-Estimated', exact: true });
  const rotation = page.getByLabel('Casts for Draft control hit', { exact: true });
  const savedRotation = page.getByLabel('Casts for Saved control hit', { exact: true });
  const hasRotation = page.getByRole('button', { name: /custom rotation \(0 casts/i });
  const savedText = () => page.evaluate(key => localStorage.getItem(key), SAVED_PRESETS_STORAGE_KEY);

  await go('/builder/advanced');
  await openMath.click({ timeout: 6000 });
  await page.getByText('Add a Trekker to your squad to calculate investment math.').waitFor();
  assert.equal(await auto.count(), 0);
  await backToBuild.click();
  await name.waitFor();

  // A live draft is distinct from the same browser's saved bookmark.
  const build = createEmptyAdvancedBuild();
  build.slots.vanguard.characterId = 103; // Amber
  build.slots.vanguard.potentials = [{ id: 510305, rarity: 2, level: 6 }]; // Greed Gunfire
  build.mainDiscs[0].discId = 211001; // Crisp Morning
  const entry = {
    id: 'draft-control-hit',
    source: 'custom',
    name: 'Draft control hit',
    damageType: 'Skill',
    scalingStat: 'ATK',
    motionValuePct: 100,
    hits: 1,
    casts: 2,
  };
  build.rotation = { version: 1, slots: { vanguard: [entry] } };
  const saved = upsertSavedPreset([], {
    ...build, name: 'Bookmark', mode: 'advanced',
    combatRotation: {
      ...build.rotation,
      slots: { vanguard: [{ ...entry, name: 'Saved control hit', casts: 4 }] },
    },
  });
  assert.ok(saved);
  await page.evaluate(([key, list, draftKey]) => {
    localStorage.setItem(key, JSON.stringify(list));
    localStorage.removeItem(draftKey);
  }, [SAVED_PRESETS_STORAGE_KEY, saved.list, ACTIVE_DRAFT_STORAGE_KEY]);
  const before = await savedText();
  const payload = encodeURIComponent(compressAdvancedBuild(build));
  await go('/builder/advanced?b=' + payload);
  await page.getByRole('button', { name: /slot vanguard: amber/i }).waitFor();
  await name.fill('Unbookmarked team');
  await openMath.press('Enter');
  await rotation.waitFor();
  assert.equal(await rotation.inputValue(), '2');
  assert.equal(await page.locator(':focus').getAttribute('id'), 'investment-math');
  assert.equal(await savedRotation.count(), 0);
  await page.getByRole('button', { name: 'Assumptions', exact: true }).click();
  await page.getByRole('button', { name: 'Slot 1: Crisp Morning' }).waitFor();
  const basePotential = page.getByRole('button', { name: 'Greed Gunfire', exact: true });
  const upgradedPotential = page.getByRole('button', { name: 'Greed Gunfire +3', exact: true });
  const description = page.getByRole('dialog', { name: 'Greed Gunfire description' });
  await basePotential.press('Enter');
  assert.match(await description.innerText(), /Lv\.6/);
  assert.match(await description.innerText(), /reloads the magazine/);
  assert.equal(await basePotential.getAttribute('aria-expanded'), 'true');
  assert.equal(await upgradedPotential.getAttribute('aria-expanded'), 'false');
  await page.keyboard.press('Escape');
  await description.waitFor({ state: 'hidden' });
  assert.equal(await basePotential.evaluate(el => el === document.activeElement), true);
  await upgradedPotential.click();
  assert.match(await description.innerText(), /Lv\.9/);
  await description.getByRole('button', { name: 'Close description' }).click();
  await description.waitFor({ state: 'hidden' });
  assert.equal(new URL(page.url()).pathname, '/builder/advanced');
  assert.equal(new URL(page.url()).search, '');
  await rotation.fill('0');
  await hasRotation.waitFor();
  assert.equal(await auto.getAttribute('aria-pressed'), 'false');

  // The browser's Back and Forward both stay inside the editor.
  await page.goBack();
  await name.waitFor();
  assert.equal(await name.inputValue(), 'Unbookmarked team');
  await page.goForward();
  await rotation.waitFor();
  assert.equal(await rotation.inputValue(), '0');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await rotation.waitFor();
  assert.equal(await rotation.inputValue(), '0');
  assert.equal(await savedText(), before);

  await auto.click();
  await rotation.waitFor({ state: 'hidden' });
  assert.equal(await auto.getAttribute('aria-pressed'), 'true');
  await backToBuild.click();
  await name.waitFor();
  assert.equal(await name.inputValue(), 'Unbookmarked team');
  await openMath.click();
  await auto.waitFor();
  assert.equal(await auto.getAttribute('aria-pressed'), 'true');
  assert.equal(await savedText(), before);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));

  // Also exercise a dirty draft that is still associated with the bookmark's ID.
  await page.evaluate(key => localStorage.removeItem(key), ACTIVE_DRAFT_STORAGE_KEY);
  await go('/builder/advanced?saved=' + encodeURIComponent(saved.record.id));
  await page.getByRole('button', { name: /slot vanguard: amber/i }).waitFor();
  assert.equal(await name.inputValue(), 'Bookmark');
  await name.fill('Changed bookmark draft');
  await openMath.click();
  await savedRotation.waitFor();
  assert.equal(await savedRotation.inputValue(), '4');
  await savedRotation.fill('3');
  await page.waitForFunction(([key, id]) => {
    const draft = JSON.parse(localStorage.getItem(key) || '{}').advanced;
    return draft?.id === id && draft.rotation?.slots?.vanguard?.[0]?.casts === 3;
  }, [ACTIVE_DRAFT_STORAGE_KEY, saved.record.id]);
  assert.equal(await savedText(), before);

  // Saved math retains its own initial rotation, independent of the draft.
  await go('/builds/local?id=' + encodeURIComponent(saved.record.id) + '&tab=math');
  await savedRotation.waitFor();
  assert.equal(await savedRotation.inputValue(), '4');
  await basePotential.press('Enter');
  assert.match(await description.innerText(), /Lv\.6/);
  await page.keyboard.press('Escape');
  await description.waitFor({ state: 'hidden' });
  assert.equal(await savedText(), before);
  // Compare a build with implicit starter notes against the same values set explicitly.
  const control = createEmptyAdvancedBuild();
  control.slots.vanguard = {
    characterId: 103,
    potentials: [{ id: 510305, rarity: 2, level: 6 }],
  };
  control.mainDiscs[0] = { discId: 214017, level: 90, crescendo: 1 }; // Fireworks
  control.supportDiscs[0] = { discId: 214001, level: 90, crescendo: 1, phase: 8 }; // Meowing Cat God
  control.rotation = { version: 1, slots: { vanguard: [
    { ...entry, damageType: 'Auto Attack', name: 'Amber control hit' },
  ] } };
  const controlSaved = upsertSavedPreset([], {
    ...control, name: 'Damage control', mode: 'advanced', combatRotation: control.rotation,
  });
  assert.ok(controlSaved);
  const controlRotation = page.getByLabel('Casts for Amber control hit', { exact: true });
  const teamTalentDamage = async () => {
    const row = page.getByRole('row', { name: /^Amber T5/ });
    return Number((await row.getByRole('cell').nth(3).innerText()).replaceAll(',', ''));
  };
  const chooseTarget = async () => {
    await page.getByRole('button', { name: 'Assumptions', exact: true }).click();
    await page.getByRole('button', { name: 'Build Target', exact: true }).click();
  };
  await page.evaluate(([savedKey, list, draftKey]) => {
    localStorage.setItem(savedKey, JSON.stringify(list));
    localStorage.removeItem(draftKey);
  }, [SAVED_PRESETS_STORAGE_KEY, controlSaved.list, ACTIVE_DRAFT_STORAGE_KEY]);
  await go('/builder/advanced?saved=' + encodeURIComponent(controlSaved.record.id));
  await page.getByRole('button', { name: /slot vanguard: amber/i }).waitFor();
  await openMath.click();
  await controlRotation.waitFor();
  assert.equal(await teamTalentDamage(), 64018); // Lv 1 Harmony
  await chooseTarget();
  assert.equal(await teamTalentDamage(), 62153);
  await backToBuild.click();
  for (const [note, visible] of [['Ignis', '11'], ['Luck', '3']]) {
    const input = page.getByLabel('Melody of ' + note + ' total count', { exact: true });
    assert.equal(await input.inputValue(), visible);
    await input.fill('12');
    await input.fill(visible);
  }
  await openMath.click();
  await controlRotation.waitFor();
  await chooseTarget();
  assert.equal(await teamTalentDamage(), 62153);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await controlRotation.waitFor();
  await chooseTarget();
  assert.equal(await teamTalentDamage(), 62153);
  await go('/builds/local?id=' + encodeURIComponent(controlSaved.record.id) + '&tab=math');
  await controlRotation.waitFor();
  assert.equal(await teamTalentDamage(), 64018);
  await chooseTarget();
  assert.equal(await teamTalentDamage(), 62153);

  // A hypothetical Lv6 assumption updates Auto's damage mix without editing the draft.
  control.slots.vanguard.potentials[0].level = 1;
  delete control.rotation;
  await page.evaluate(key => localStorage.removeItem(key), ACTIVE_DRAFT_STORAGE_KEY);
  await go('/builder/advanced?b=' + encodeURIComponent(compressAdvancedBuild(control)));
  await page.getByRole('button', { name: /slot vanguard: amber/i }).waitFor();
  await openMath.click();
  await auto.waitFor();
  const beforeUniform = await teamTalentDamage();
  await page.getByRole('button', { name: 'Assumptions', exact: true }).click();
  await page.getByRole('button', { name: 'Uniform Lv 6', exact: true }).click();
  assert.equal(await teamTalentDamage(), 2799773);
  assert.notEqual(beforeUniform, await teamTalentDamage());
  await page.getByRole('button', { name: 'Build Preset', exact: true }).click();
  assert.equal(await teamTalentDamage(), beforeUniform);

  console.log('Advanced Math checks passed: empty, live unsaved draft, zero casts, Back/Forward, reload, Auto, matching-ID bookmark isolation, potential descriptions, absolute starter-note parity, and Uniform Lv 6 Auto estimates.');
} finally {
  await browser.close();
}
