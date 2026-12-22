// Run against an isolated dev server: node --test scripts/check-roadmap.mjs
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';

const base = new URL(process.env.ROADMAP_PREVIEW_URL ?? 'http://127.0.0.1:35863');
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname), 'Use a local preview');
const PLAYABLE_TITLE = 'Sweetness Brewing, Rich as Wine';
const RESET = '2026-12-17T20:00:00Z';
let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

async function withRoadmap(check, { width = 1440, height = 900, fixedAt, ...contextOptions } = {}) {
  const page = await browser.newPage({ viewport: { width, height }, ...contextOptions });
  try {
    page.setDefaultTimeout(12_000);
    await page.route('**/*', (route) => {
      const url = new URL(route.request().url());
      return url.origin !== base.origin || url.pathname.startsWith('/_vercel/') || url.pathname.startsWith('/api/')
        ? route.abort()
        : route.continue();
    });
    if (fixedAt) {
      await page.clock.install({ time: new Date(Date.parse(fixedAt) - 60_000) });
      await page.clock.pauseAt(new Date(fixedAt));
    }
    const response = await page.goto(new URL('/roadmap', base).href, { waitUntil: 'domcontentloaded' });
    assert.equal(response.status(), 200);
    return await check(page);
  } finally {
    await page.close();
  }
}

const timeline = (page) => page.getByRole('region', { name: /^Schedule timeline/ });
const results = (page) => page.getByRole('region', { name: 'Schedule search results' });
const search = (page) => page.getByRole('textbox', { name: 'Search banners, bosses, events' });

async function getTimeline(page) {
  const switcher = page.getByRole('button', { name: 'Timeline', exact: true });
  if (await switcher.isVisible() && await switcher.getAttribute('aria-pressed') !== 'true') {
    await switcher.click();
  }
  return timeline(page);
}

function todayVisible(page) {
  return page.waitForFunction(() => {
    const port = document.querySelector('[aria-label^="Schedule timeline"]');
    const today = port && Array.from(port.querySelectorAll('span, a')).find((element) => element.textContent === 'Today');
    if (!port || !today) return false;
    const viewport = port.getBoundingClientRect();
    const marker = today.getBoundingClientRect();
    return port.scrollLeft > 1_000 && marker.left >= viewport.left + 100 && marker.right <= viewport.right;
  }, null, { timeout: 4_000 });
}

test('a fresh desktop load positions Today inside the visible date grid', async () => {
  await withRoadmap(async (page) => {
    await timeline(page).waitFor();
    await todayVisible(page);
  });
});

test('mobile result opens a visible, focused matching timeline event', async () => {
  await withRoadmap(async (page) => {
    await search(page).fill('Sweetness Brewing');
    await results(page).getByRole('button', { name: new RegExp(PLAYABLE_TITLE) }).click();
    await timeline(page).waitFor();
    await page.waitForFunction((title) => {
      const card = document.querySelector('[data-roadmap-item="event-riot-of-blooms-dec26"]');
      const port = card?.closest('[role="region"]');
      const label = Array.from(card?.querySelectorAll('span, a') ?? []).find((node) => node.textContent === title);
      const titleBox = label?.getBoundingClientRect();
      const viewport = port?.getBoundingClientRect();
      return Boolean(card && card === document.activeElement && titleBox && viewport &&
        titleBox.width > 0 && titleBox.top >= 0 && titleBox.bottom <= innerHeight &&
        titleBox.right > viewport.left + 100 && titleBox.left < viewport.right);
    }, PLAYABLE_TITLE, { timeout: 12_000 });
  }, { width: 390, height: 844, isMobile: true, hasTouch: true });
});

test('320px defaults to Agenda without clipping, and an intentional view survives resizing', async () => {
  await withRoadmap(async (page) => {
    const agenda = page.getByRole('button', { name: 'Agenda', pressed: true });
    await agenda.waitFor();
    assert.equal(await timeline(page).isVisible(), false);
    await page.getByRole('heading', { name: 'Ending soon' }).waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);

    await page.getByRole('button', { name: 'Timeline', exact: true }).click();
    await todayVisible(page);
    await page.setViewportSize({ width: 1024, height: 900 });
    await page.getByRole('button', { name: 'Agenda', exact: true }).click();
    await page.setViewportSize({ width: 320, height: 760 });
    await page.setViewportSize({ width: 1024, height: 900 });
    assert.equal(await agenda.isVisible(), true);
    assert.equal(await timeline(page).isVisible(), false);
  }, { width: 320, height: 760, isMobile: true, hasTouch: true, fixedAt: '2026-12-17T19:30:00Z' });
});

test('Jump to Active clears an old search and reveals Today again', async () => {
  await withRoadmap(async (page) => {
    await timeline(page).waitFor();
    await search(page).fill('Blades Beneath');
    await results(page).getByRole('button').first().click();
    await page.getByRole('button', { name: 'Jump to Active' }).click();
    assert.equal(await search(page).inputValue(), '');
    assert.equal(await results(page).count(), 0);
    await todayVisible(page);
  });
});

test('Categories moves focus to a checkbox and Escape restores the trigger', async () => {
  await withRoadmap(async (page) => {
    const trigger = page.getByRole('button', { name: /^Categories/ });
    await trigger.focus();
    await page.keyboard.press('ArrowDown');
    const items = page.getByRole('menuitemcheckbox');
    assert.equal(await items.first().count(), 1);
    assert.equal(await items.first().evaluate((element) => element === document.activeElement), true);
    await page.keyboard.press('ArrowDown');
    assert.equal(await items.nth(1).evaluate((element) => element === document.activeElement), true);
    await page.keyboard.press('Space');
    assert.equal(await items.nth(1).getAttribute('aria-checked'), 'false');
    await page.keyboard.press('Escape');
    assert.equal(await trigger.getAttribute('aria-expanded'), 'false');
    assert.equal(await trigger.evaluate((element) => element === document.activeElement), true);
  });
});

test('the gameplay milestone stops being live at reset and refreshes on tab return', async () => {
  await withRoadmap(async (page) => {
    const port = await getTimeline(page);
    const active = async (id) => (await port.locator(`[data-roadmap-item="${id}"]`).getAttribute('data-ongoing')) === 'true';
    const playable = 'event-riot-of-blooms-dec26';
    await page.getByRole('button', { name: 'Jump to Active' }).click();
    assert.equal(await active(playable), true);
    await page.clock.fastForward(2_000);
    assert.equal(await active(playable), false, 'live badge clears after the playable window ends');
    assert.equal(await active('event-urgent-bounty-dec26'), true, 'next event is live at reset');

    await page.clock.setSystemTime(new Date(Date.parse(RESET) - 60_000));
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    assert.equal(await active(playable), true, 'focusing the tab refreshes its wall clock');
  }, { fixedAt: '2026-12-17T19:59:58Z', timezoneId: 'Asia/Bangkok' });
});

test('timeline popup shows exact dates on hover, supports focus and Escape, and stays in view', async () => {
  await withRoadmap(async (page) => {
    await page.getByRole('button', { name: 'Local', exact: true }).click();
    const card = page.locator('[data-roadmap-item="event-riot-of-blooms-dec26"]');
    await card.waitFor();
    const title = card.getByRole('link', { name: PLAYABLE_TITLE, exact: true });
    await title.hover();
    const tip = page.getByRole('tooltip');
    await tip.getByText(PLAYABLE_TITLE, { exact: true }).waitFor();
    assert.match(await tip.innerText(), /Dec 18, 02:59 GMT\+7/);
    assert.match(await tip.innerText(), /Shop closes Dec 22, 09:59 GMT\+7/);
    const bounds = await tip.boundingBox();
    assert.ok(bounds && bounds.x > 0 && bounds.y > 0 && bounds.x + bounds.width <= 1440);
    await page.keyboard.press('Escape');
    await tip.waitFor({ state: 'hidden' });
    await card.focus();
    await tip.waitFor();
    await page.keyboard.press('Escape');
    await tip.waitFor({ state: 'hidden' });
    assert.ok(await card.evaluate((node) => node === document.activeElement));
  }, { fixedAt: '2026-12-16T00:00:00Z', timezoneId: 'Asia/Bangkok' });
});

test('tap on a timeline bar opens its popup without intercepting title links', async () => {
  await withRoadmap(async (page) => {
    await search(page).fill('Sweetness Brewing');
    await results(page).getByRole('button', { name: new RegExp(PLAYABLE_TITLE) }).click();
    const card = page.locator('[data-roadmap-item="event-riot-of-blooms-dec26"]');
    await card.waitFor();
    await page.keyboard.press('Escape');
    const pos = await card.evaluate((node) => {
      const bounds = node.getBoundingClientRect();
      const port = node.closest('[data-roadmap-scrollport]').getBoundingClientRect();
      return { x: Math.max(bounds.left, port.left + 112) + 13, y: Math.min(bounds.bottom - 4, innerHeight - 5) };
    });
    await page.touchscreen.tap(pos.x, pos.y);
    await page.getByRole('tooltip').getByText(PLAYABLE_TITLE, { exact: true }).waitFor();
    await page.touchscreen.tap(10, 10);
    await page.getByRole('tooltip').waitFor({ state: 'hidden' });
    assert.match(await card.getByRole('link', { name: PLAYABLE_TITLE, exact: true }).getAttribute('href'), /^https:\/\//);
  }, { width: 390, height: 844, hasTouch: true, isMobile: true, fixedAt: '2026-12-16T00:00:00Z' });
});

test('shop-only search keeps the event bar at play duration and exposes the closing time in the popup', async () => {
  await withRoadmap(async (page) => {
    await search(page).fill('Event Shop');
    await results(page).getByRole('button', { name: /Sweetness Brewing: Event Shop/ }).click();
    const card = page.locator('[data-roadmap-item="event-riot-of-blooms-dec26"]');
    await card.waitFor();
    await page.getByRole('tooltip').getByText(/Shop closes Dec 21, 19:59 GMT-7/).waitFor();
    assert.equal(await page.locator('[data-roadmap-item="event-sweetness-brewing-shop-dec26"]').count(), 0);
    assert.ok((await card.boundingBox()).width < 460, '14 days of play at the default 32px/day zoom');
    assert.ok(await card.evaluate((node) => node === document.activeElement));
  }, { fixedAt: '2026-12-16T00:00:00Z' });
});

test('2.3 dual-rate-up exposes all four encyclopedia targets without adding a separate shop bar', async () => {
  await withRoadmap(async (page) => {
    const port = await getTimeline(page);
    const card = port.locator('[data-roadmap-item="banner-gacha-10166"]');
    for (const [name, href] of [
      ['Trekker: Snowish Nazuna', '/trekkers/Snowish%20Nazuna'],
      ['Trekker: Snowish Laru', '/trekkers/Snowish%20Laru'],
      ['Runic Disc: Starlight in My Palm', '/discs/starlight-in-my-palm'],
      ['Runic Disc: Snowy Night Surprise', '/discs/snowy-night-surprise'],
    ]) {
      const link = card.getByRole('link', { name, exact: true });
      assert.equal(await link.getAttribute('href'), href);
    }
    await search(page).fill('Snowish Laru');
    await results(page).getByRole('button', { name: /Snowish Nazuna.*Snowish Laru/ }).first().click();
    await card.waitFor();
    assert.equal(await port.locator('[data-roadmap-item="event-snowy-night-duel-shop-dec26"]').count(), 0);
  }, { fixedAt: '2026-12-22T11:00:00Z' });
});
