// Run against a local dev server: node scripts/check-damage.mjs http://127.0.0.1:3000
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { SAVED_PRESETS_STORAGE_KEY, upsertSavedPreset } from '../src/lib/saved-presets.ts';
import { compressAdvancedBuild, createEmptyAdvancedBuild } from '../src/lib/utils.ts';

const base = new URL(process.argv[2] ?? 'http://127.0.0.1:3000');
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname), 'Use a local preview');
const shared = createEmptyAdvancedBuild();
shared.name = 'Shared Amber';
shared.slots.vanguard.characterId = 103;
const local = createEmptyAdvancedBuild();
local.slots.vanguard.characterId = 133;
local.slots.support.characterId = 142;
const hit = {
  id: 'unit-hit', source: 'custom', name: 'Control hit', damageType: 'Skill',
  scalingStat: 'ATK', motionValuePct: 100, hits: 1, casts: 1,
};
const saved = upsertSavedPreset([], {
  ...local, name: 'Saved Nazuka', mode: 'advanced',
  combatRotation: {
    version: 1,
    slots: { vanguard: [hit], support: [{ ...hit, name: 'Idle support', casts: 0 }] },
  },
});
assert.ok(saved);

const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(60_000);
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== base.origin || url.pathname.startsWith('/_vercel/')) return route.abort();
    if (url.pathname.startsWith('/api/')) return route.fulfill({ json: {} });
    return route.continue();
  });
  const go = path => page.goto(new URL(path, base).href, { waitUntil: 'domcontentloaded' });
  const edit = page.getByRole('link', { name: 'Edit in Advanced Visualizer' });
  const select = page.getByLabel('Load saved builds', { exact: true });
  const output = page.getByRole('table', { name: 'Damage by Trekker' });
  const rows = page.getByRole('table', { name: 'Damage breakdown by ability' });
  const hitRow = rows.getByRole('row').filter({ hasText: hit.name });
  const damage = async () => Number((await hitRow.locator('summary').innerText()).replaceAll(',', ''));

  await go('/damage?b=invalid');
  await page.getByRole('alert').filter({ hasText: /invalid|incomplete/i }).waitFor();
  assert.equal(await output.count(), 0);
  assert.equal(await edit.count(), 0);
  await page.evaluate(([key, list]) => localStorage.setItem(key, JSON.stringify(list)),
    [SAVED_PRESETS_STORAGE_KEY, saved.list]);
  await go('/damage?b=' + encodeURIComponent(compressAdvancedBuild(shared)));
  await page.getByText('Shared Amber', { exact: true }).waitFor();
  assert.match(await edit.getAttribute('href'), /advanced\?b=/);
  await select.selectOption(saved.record.id);
  await page.getByLabel('Idle support casts').waitFor();
  assert.equal(await page.getByLabel('Idle support casts').inputValue(), '0');
  assert.match(await output.getByRole('row').filter({ hasText: 'Cosette' }).innerText(), /\b0\s+0\.0%/);
  assert.equal(await edit.getAttribute('href'), '/builder/advanced?saved=' + saved.record.id);
  assert.equal(new URL(page.url()).searchParams.has('b'), false);
  await page.reload();
  await edit.click();
  await page.getByText('Nazuka', { exact: true }).first().waitFor();
  await page.getByRole('link', { name: 'Theoretical Damage Calculator' }).click();
  assert.equal(await page.getByLabel('Idle support casts').inputValue(), '0');

  await page.getByLabel('Nazuka talent tier').selectOption('1');
  const realistic = await damage();
  await page.getByRole('button', { name: 'Ideal', exact: true }).click();
  assert.ok(await damage() > realistic);
  await page.getByRole('button', { name: 'Realistic', exact: true }).click();
  assert.equal(await damage(), realistic);
  await hitRow.locator('summary').click();
  assert.equal(await hitRow.locator('dd').count(), 2);
  assert.ok(await rows.evaluate(el => el.scrollWidth <= el.parentElement.clientWidth + 1));
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await page.getByRole('button', { name: 'Clear selection' }).click();
  await output.waitFor({ state: 'detached' });
  assert.equal(new URL(page.url()).search, '');
  assert.equal(await edit.count(), 0);
  console.log('Damage checks passed: shared/saved switch, rotation, Advanced round trip, uptime, mobile raw details, clear.');
} finally {
  await browser.close();
}
