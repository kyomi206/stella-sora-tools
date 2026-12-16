// Run against a loopback preview: node --test scripts/check-affinity.mjs
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';

const base = new URL(process.env.AFFINITY_PREVIEW_URL ?? 'http://127.0.0.1:35866');
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname), 'Use a local preview');
let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

async function withAffinity(viewport, check, mobile = false) {
  const page = await browser.newPage({ viewport, isMobile: mobile, hasTouch: mobile });
  try {
    page.setDefaultTimeout(12_000);
    await page.route('**/*', (route) => {
      const url = new URL(route.request().url());
      return url.origin !== base.origin || url.pathname.startsWith('/api/') || url.pathname.startsWith('/_vercel/')
        ? route.abort()
        : route.continue();
    });
    const response = await page.goto(new URL('/bond?id=103', base).href, { waitUntil: 'domcontentloaded' });
    assert.equal(response.status(), 200);
    await check(page);
  } finally {
    await page.close();
  }
}

const fill = (page) => page.getByRole('button', { name: 'Fill with Favorites' });
const count = (page, name) => page.getByRole('spinbutton', { name: name + ' count', exact: true });

test('Affinity top-up keeps manual counts and honors earned EXP', () => withAffinity({ width: 1440, height: 900 }, async (page) => {
  await count(page, 'Sweet Ice Furry').fill('16');
  await count(page, 'Card Capturer').fill('4');
  await page.getByText('99% Complete', { exact: true }).waitFor();
  await page.getByRole('spinbutton', { name: /EXP earned at Lv/ }).fill('50');
  await page.getByRole('button', { name: '5-Star Exquisite Gift' }).click();
  await fill(page).press('Enter');
  await page.getByText('Target Met', { exact: true }).waitFor();
  await page.getByText('(+175 EXP overflow)', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'All', exact: true }).click();
  assert.equal(await count(page, 'Sweet Ice Furry').inputValue(), '16');
  assert.equal(await count(page, 'Card Capturer').inputValue(), '5');
  assert.equal(await fill(page).getAttribute('aria-disabled'), 'true');
  await fill(page).press('Enter');
  assert.equal(await count(page, 'Card Capturer').inputValue(), '5');
}));

test('Affinity top-up is tappable on a narrow phone and reset restores it', () => withAffinity({ width: 320, height: 780 }, async (page) => {
  await fill(page).tap();
  await page.getByText('Target Met', { exact: true }).waitFor();
  assert.equal(await count(page, 'Ultra-Precision Photo Capturer').inputValue(), '11');
  await page.getByText('11 gifts · 2 mail days', { exact: true }).waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await page.getByRole('button', { name: 'Clear gifts' }).tap();
  await page.getByText('33,000 EXP remaining', { exact: true }).waitFor();
  assert.equal(await fill(page).getAttribute('aria-disabled'), 'false');
}, true));


// Approved mockup: filtered grid never hides the actual mail plan.
test('gift plan stays above the fold and independent from filters on phone', () => withAffinity({ width: 390, height: 844 }, async (page) => {
  const plan = page.getByRole('region', { name: 'Gift plan' });
  await fill(page).tap();
  await plan.getByText('Ultra-Precision Photo Capturer', { exact: true }).waitFor();
  assert.match(await plan.innerText(), /11 gifts.*2 mail days/s);
  assert.ok(await plan.evaluate(el => el.getBoundingClientRect().bottom <= innerHeight));
  await page.getByRole('button', { name: '3-Star Common Gift' }).tap();
  assert.equal(await count(page, 'Ultra-Precision Photo Capturer').count(), 0);
  assert.match(await plan.innerText(), /Ultra-Precision Photo Capturer.*11/s);
  assert.match(await plan.innerText(), /2 mail days/);
  assert.equal(await page.getByRole('button', { name: 'Details for Card Capturer' }).getByRole('img', { name: '3-Star' }).count(), 1);
}, true));

test('desktop hover and keyboard reveal gift EXP without changing the count', () => withAffinity({ width: 1440, height: 900 }, async (page) => {
  const button = page.getByRole('button', { name: 'Details for Ultra-Precision Photo Capturer' });
  const quantity = count(page, 'Ultra-Precision Photo Capturer');
  const tip = page.getByRole('tooltip').filter({ hasText: 'Ultra-Precision Photo Capturer' });
  await button.hover();
  await tip.waitFor();
  assert.match(await tip.innerText(), /3,000 EXP/);
  await tip.hover();
  assert.ok(await tip.isVisible());
  await page.keyboard.press('Escape');
  await tip.waitFor({ state: 'hidden' });
  await page.keyboard.press('Tab');
  await button.focus();
  await tip.waitFor();
  await page.keyboard.press('Escape');
  await tip.waitFor({ state: 'hidden' });
  assert.equal(await quantity.inputValue(), '0');
  await page.getByRole('button', { name: 'Increase Ultra-Precision Photo Capturer' }).click();
  assert.equal(await quantity.inputValue(), '1');
  await page.getByRole('button', { name: 'Decrease Ultra-Precision Photo Capturer' }).click();
  assert.equal(await quantity.inputValue(), '0');
}));

test('touch opens the gift dialog and dismisses outside without adding a gift', () => withAffinity({ width: 320, height: 780 }, async (page) => {
  const button = page.getByRole('button', { name: 'Details for Ultra-Precision Photo Capturer' });
  const panel = page.getByRole('dialog', { name: 'Ultra-Precision Photo Capturer' });
  await button.tap();
  await panel.waitFor();
  assert.equal(await count(page, 'Ultra-Precision Photo Capturer').inputValue(), '0');
  const box = await panel.boundingBox();
  assert.ok(box.x >= 0 && box.x + box.width <= 320 && box.y >= 0 && box.y + box.height <= 780);
  await page.getByRole('button', { name: 'Increase Ultra-Precision Photo Capturer' }).tap();
  await panel.waitFor({ state: 'hidden' });
  assert.equal(await count(page, 'Ultra-Precision Photo Capturer').inputValue(), '1');
}, true));

test('the original Trekker portrait opens the picker and Escape restores focus', () => withAffinity({ width: 1440, height: 900 }, async (page) => {
  const portrait = page.getByRole('button', { name: 'Change Trekker: currently Amber' });
  await portrait.click();
  const picker = page.getByRole('dialog', { name: /Select Trekker/ });
  await picker.waitFor();
  await page.keyboard.press('Escape');
  await picker.waitFor({ state: 'hidden' });
  assert.equal(await portrait.evaluate(el => document.activeElement === el), true);
}));

test('gift detail matches preference groups and leaves the quantity alone', () => withAffinity({ width: 390, height: 844 }, async (page) => {
  const button = page.getByRole('button', { name: 'Details for Sweet Ice Furry' });
  await button.tap();
  const panel = page.getByRole('dialog', { name: 'Sweet Ice Furry' });
  await panel.waitFor();
  const panelText = await panel.innerText();
  assert.match(panelText, /Loved by.*3,000 EXP/s);
  assert.match(panelText, /Liked by everyone else \(2,000 EXP\)/);
  assert.match(panelText, /Disliked by.*1,600 EXP/s);
  assert.match(panelText, /half.price|half off|half-off/i);
  const wiki = panel.getByRole('link', { name: /wiki/i });
  assert.match(await wiki.getAttribute('href'), /Sweet_Ice_Furry$/);
  const heads = panel.getByRole('list').locator('img');
  assert.ok(await heads.count() > 0 && await heads.count() < 43);
  assert.equal(await panel.getByRole('img', { name: 'Amber', exact: true }).count(), 0);
  const gold = panel.locator('li[data-rarity="4"]').first();
  const purple = panel.locator('li[data-rarity="5"]').first();
  assert.equal(await gold.evaluate(el => getComputedStyle(el).borderColor), 'rgb(224, 177, 76)');
  assert.match(await purple.evaluate(el => getComputedStyle(el).backgroundImage), /linear-gradient/);
  assert.ok(await heads.first().evaluate(el => el.offsetWidth >= 46));
  assert.ok(await heads.evaluateAll(images => images.every(img => /^\/trekker-heads\/\d+\.webp$/.test(img.getAttribute('src')))));
  await heads.evaluateAll(images => images.forEach(img => { img.loading = 'eager'; }));
  await page.waitForFunction(() => [...document.querySelectorAll('.bond-gift-details li img')].every(img => img.naturalWidth === 112 && img.naturalHeight === 112 && !img.dataset.fallback));
  assert.equal(await heads.first().evaluate(img => getComputedStyle(img.parentElement).borderRadius), '6.4px');
  const box = await panel.boundingBox();
  assert.ok(box.x >= 0 && box.x + box.width <= 390 && box.y >= 0 && box.y + box.height <= 844);
  await panel.getByRole('button', { name: 'Close gift details' }).tap();
  await panel.waitFor({ state: 'hidden' });
  assert.equal(await count(page, 'Sweet Ice Furry').inputValue(), '0');
}, true));

test('desktop gift details float beside the tile without blocking nearby controls', () => withAffinity({ width: 1440, height: 900 }, async (page) => {
  const gift = page.getByRole('button', { name: 'Details for Sweet Ice Furry' });
  await gift.click();
  const panel = page.getByRole('dialog', { name: 'Sweet Ice Furry' });
  await panel.waitFor();
  assert.notEqual(await panel.getAttribute('aria-modal'), 'true');
  const a = await gift.boundingBox();
  const b = await panel.boundingBox();
  const gap = Math.min(Math.abs(b.x - a.x - a.width), Math.abs(a.x - b.x - b.width));
  assert.ok(gap <= 16, 'panel should touch the gift side, not center on the page');
  assert.equal(await panel.locator('.bond-gift-details-body').evaluate(e => getComputedStyle(e).overflowY), 'auto');
  await page.getByRole('button', { name: 'Increase Sweet Ice Furry' }).click({ timeout: 1500 });
  await panel.waitFor({ state: 'hidden' });
  assert.equal(await count(page, 'Sweet Ice Furry').inputValue(), '1');
  await gift.click();
  await panel.waitFor();
  await page.keyboard.press('Escape');
  await panel.waitFor({ state: 'hidden' });
  assert.equal(await gift.evaluate(el => document.activeElement === el), true);
}));
