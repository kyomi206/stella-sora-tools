// Run against a local dev server: node scripts/check-navigation.mjs http://127.0.0.1:3000
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { SAVED_PRESETS_STORAGE_KEY, upsertSavedPreset } from '../src/lib/saved-presets.ts';
import { unpackPresetCode } from '../src/lib/preset-code.ts';

const base = new URL(process.argv[2] ?? 'http://127.0.0.1:3000');
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname), 'Use an isolated local preview');
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(45_000);
  await page.addInitScript(() => localStorage.setItem('sstt_bastelina_minimized', 'true'));
  page.setDefaultNavigationTimeout(120_000);
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== base.origin || url.pathname.startsWith('/_vercel/')) return route.abort();
    if (url.pathname.startsWith('/api/')) return route.fulfill({ json: {} });
    return route.continue();
  });
  const go = async (path) => {
    const response = await page.goto(new URL(path, base).href, { waitUntil: 'domcontentloaded' });
    assert.equal(response.status(), 200, path);
  };
  const nav = page.locator('aside[aria-label="Tools Navigation Sidebar"]');
  const crumbs = page.getByRole('navigation', { name: 'Breadcrumb' });
  const toggle = page.locator('header:has(nav[aria-label="Breadcrumb"]) button').first();
  await go('/');
  await page.getByRole('button', { name: 'Open navigation menu' }).waitFor();
  assert.equal(await toggle.getAttribute('aria-label'), 'Open navigation menu');
  assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
  await toggle.click();
  await nav.waitFor({ state: 'visible' });
  assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
  await page.keyboard.press('Escape');
  await nav.waitFor({ state: 'hidden' });
  assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
  assert.equal(await page.getByRole('button', { name: 'Close navigation menu' }).count(), 0);
  assert.equal(await toggle.evaluate((el) => document.activeElement === el), true);
  await toggle.click();
  await nav.getByRole('link', { name: 'Resource Calculator' }).click();
  await page.waitForURL('**/calculator', { waitUntil: 'commit' });
  await page.getByRole('heading', { name: 'Resource Calculator', exact: true }).waitFor();
  await nav.waitFor({ state: 'hidden' });
  assert.match(await page.locator('main').innerText(), /excludes? (?:ordinary )?leveling EXP/i);
  await page.setViewportSize({ width: 1366, height: 800 });
  await nav.waitFor({ state: 'visible' });
  const railToggle = page.getByRole('button', { name: /^(Expand|Collapse) sidebar$/ });
  const before = await railToggle.getAttribute('aria-expanded');
  await railToggle.click();
  await page.getByRole('button', { name: before === 'true' ? 'Expand sidebar' : 'Collapse sidebar' }).waitFor();
  const expanded = await toggle.getAttribute('aria-expanded');
  assert.equal(await toggle.getAttribute('aria-label'), expanded === 'true' ? 'Collapse sidebar' : 'Expand sidebar');

  await go('/');
  const home = page.locator('main');
  const featured = home.getByRole('link', { name: /^View .+ in the Trekker Encyclopedia$/ });
  const { name, href } = await featured.evaluate((link) => ({
    name: link.getAttribute('aria-label').slice('View '.length, -' in the Trekker Encyclopedia'.length),
    href: link.getAttribute('href'),
  }));
  assert.equal(href, '/trekkers/' + encodeURIComponent(name));
  const resourceTool = home.getByRole('navigation', { name: 'Tools & Calculators' })
    .getByRole('link', { name: 'Resource Calculator', exact: true });
  assert.doesNotMatch(await resourceTool.innerText(), /level-up exp/i);
  await go('/builds');
  const seed = upsertSavedPreset([], {
    name: 'Navigation fixture',
    mode: 'advanced',
    slots: unpackPresetCode('AAAAkAAAAIIAAACgzbADDADNgBgMADAGw22A'),
  });
  assert.ok(seed);
  await page.evaluate(([key, value]) => localStorage.setItem(key, JSON.stringify(value)),
    [SAVED_PRESETS_STORAGE_KEY, seed.list]);
  await go('/builds?tab=saved');
  const title = home.locator('article a[href^="/builds/local"]').first();
  await title.waitFor();
  const detail = new URL(await title.getAttribute('href'), base);
  const id = detail.searchParams.get('id');
  assert.ok(id);
  assert.notEqual(detail.searchParams.get('tab'), 'math');
  await title.click();
  await page.waitForURL((url) => url.pathname === '/builds/local' && url.searchParams.get('id') === id);
  await home.getByRole('tab', { name: 'Build', exact: true, selected: true }).waitFor();
  assert.equal(await crumbs.locator('a[href="/builds?tab=saved"]').count(), 1);
  assert.equal(await crumbs.locator('a[href="/builds/local"]').count(), 0);
  const damage = home.getByRole('link', { name: /Open in Damage/ });
  assert.equal(await damage.getAttribute('href'), '/damage?saved=' + encodeURIComponent(id));
  await go('/builds/local?id=' + encodeURIComponent(id) + '&tab=notes');
  await home.getByRole('tab', { name: 'Build', exact: true, selected: true }).waitFor();
  await crumbs.getByRole('link', { name: 'My Saved Builds' }).click();
  await page.waitForURL('**/builds?tab=saved');
  await home.getByRole('link', { name: 'Investment Math' }).first().click();
  await home.getByRole('tab', { name: 'Math', selected: true }).waitFor();
  assert.equal(await home.locator('#theorycraft-breakdown-heading + span').innerText(), 'Estimated');
  await page.evaluate(() => {
    Storage.prototype.setItem = () => { throw new Error('Storage unavailable'); };
    Object.defineProperty(navigator, 'clipboard', { value: undefined });
  });
  await home.getByRole('button', { name: 'Save as copy' }).click();
  await home.getByRole('alert').filter({ hasText: /could not save/i }).waitFor();
  await home.getByRole('button', { name: 'Copy advanced code' }).click();
  assert.equal(await home.getByRole('textbox', { name: 'Manual build code' }).inputValue(), seed.record.advCode);
  await home.getByRole('button', { name: 'Custom Rotation', exact: true }).click();
  await home.getByRole('alert').filter({ hasText: /could not save.*rotation/i }).waitFor();
  assert.equal(await home.getByRole('button', { name: 'Custom Rotation', exact: true }).getAttribute('aria-pressed'), 'false');
  console.log('Navigation checks passed: mobile drawer, desktop rail, spotlight, resource scope, saved builds and damage handoff.');
} finally {
  await browser.close();
}
