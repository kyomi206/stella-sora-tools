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

test('touch opens the whole gift image and dismisses outside without adding a gift', () => withAffinity({ width: 320, height: 780 }, async (page) => {
  const button = page.getByRole('button', { name: 'Details for Ultra-Precision Photo Capturer' });
  const tip = page.getByRole('tooltip').filter({ hasText: 'Ultra-Precision Photo Capturer' });
  await button.tap();
  await tip.waitFor();
  assert.equal(await count(page, 'Ultra-Precision Photo Capturer').inputValue(), '0');
  const box = await tip.boundingBox();
  assert.ok(box.x >= 0 && box.x + box.width <= 320 && box.y >= 0 && box.y + box.height <= 780);
  await page.getByRole('button', { name: 'Increase Ultra-Precision Photo Capturer' }).tap();
  assert.equal(await count(page, 'Ultra-Precision Photo Capturer').inputValue(), '1');
  await tip.waitFor({ state: 'hidden' });
}, true));
