// Run against a loopback preview: node --test scripts/check-resource.mjs
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';

const base = new URL(process.env.RESOURCE_PREVIEW_URL ?? 'http://127.0.0.1:35880');
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname));
let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

async function withCalculator(width, check, { height = 844, colorScheme = "light", expandedSidebar = false } = {}) {
  const page = await browser.newPage({ viewport: { width, height }, colorScheme, reducedMotion: 'reduce' });
  try {
    page.setDefaultTimeout(7000);
    await page.addInitScript(({ colorScheme, expandedSidebar }) => {
      localStorage.setItem('ss_theme', colorScheme);
      if (expandedSidebar) localStorage.setItem('ss_sidebar_collapsed', 'false');
    }, { colorScheme, expandedSidebar });
    await page.route('**/*', route => new URL(route.request().url()).origin === base.origin &&
      !new URL(route.request().url()).pathname.startsWith('/api/') ? route.continue() : route.abort());
    const response = await page.goto(new URL('/calculator', base).href, { waitUntil: 'load' });
    assert.equal(response.status(), 200);
    await check(page);
  } finally { await page.close(); }
}

test('target presets never rewrite the current Trekker level', () => withCalculator(1440, async page => {
  const start = page.getByRole('slider', { name: 'Start level slider' });
  const target = page.getByRole('slider', { name: 'Target level slider', exact: true });
  await start.press('End');
  await page.waitForFunction(() => document.querySelector('input[aria-label="Target level slider"]')?.value === '90');
  assert.equal(await start.inputValue(), '90');
  assert.equal(await target.inputValue(), '90');
  assert.equal(await page.getByRole('button', { name: 'Lv 40', exact: true }).isDisabled(), true);
  assert.ok(await target.isDisabled());
  await start.press('ArrowLeft');
  await target.press('Home');
  assert.equal(await start.inputValue(), '89');
  assert.equal(await target.inputValue(), '89');
}));

test('removing planned skill upgrades keeps entered current ranks', () => withCalculator(1440, async page => {
  await page.getByRole('button', { name: 'Increase current level for Combat Skill' }).click();
  await page.getByRole('button', { name: 'No skill upgrades' }).click();
  const card = page.locator('[data-resource-skill="combat"]');
  assert.equal(await card.getByRole('slider').inputValue(), '2');
  assert.equal(await card.getByRole('button', { name: 'Decrease current level for Combat Skill' }).isEnabled(), true);
  await page.getByText('1,136,600', { exact: true }).first().waitFor();
}));

test('mobile Materials Bill explains the plan and preserves keyboard focus', () => withCalculator(390, async page => {
  assert.match(await page.getByRole('region', { name: 'Plan cost summary' }).innerText(), /4,278,700.*1,136,600.*3,142,100/s);
  const view = page.getByRole('button', { name: /View Bill/ });
  await view.press('Enter');
  const drawer = page.getByRole('dialog', { name: 'Materials Bill' });
  await drawer.waitFor();
  assert.equal(await drawer.getByRole('button', { name: 'Close bill drawer' }).evaluate(el => el === document.activeElement), true);
  assert.match(await drawer.innerText(), /Amber/);
  assert.match(await drawer.innerText(), /1,136,600/);
  assert.match(await drawer.innerText(), /3,142,100/);
  assert.match(await drawer.innerText(), /excludes leveling EXP/i);
  await page.keyboard.press('Tab');
  assert.equal(await drawer.evaluate(el => el.contains(document.activeElement)), true);
  await page.keyboard.press('Escape');
  await drawer.waitFor({ state: 'hidden' });
  assert.equal(await view.evaluate(el => el === document.activeElement), true);
  const steps = await page.getByRole('heading', { name: 'Level & Breakthrough' }).boundingBox();
  assert.ok(steps.y < 430, 'first plan controls should be near the top');
}));

for (const width of [320, 1024]) {
  test('no skill control overflows a card at ' + width + 'px', () => withCalculator(width, async page => {
    const cards = page.locator('[data-resource-skill]');
    await cards.first().waitFor();
    assert.equal(await cards.count(), 4);
    assert.ok(await cards.evaluateAll(elements => elements.every(card => {
      const outer = card.getBoundingClientRect();
      return [...card.querySelectorAll('button,input')].every(control => {
        const inner = control.getBoundingClientRect();
        return inner.left >= outer.left && inner.right <= outer.right;
      });
    })));
  }));
}


test('the first breakthrough boundary has the same exact costs', () => withCalculator(1440, async page => {
  await page.getByRole('button', { name: 'No skill upgrades' }).click();
  const target = page.getByRole('slider', { name: 'Target level slider', exact: true });
  await target.press('Home');
  for (let step = 1; step < 10; step++) await target.press('ArrowRight');
  assert.equal(await target.inputValue(), '10');
  const bill = page.getByRole('complementary', { name: 'Materials bill' });
  await bill.getByText(/No breakthroughs or skill upgrades/i).waitFor();
  await target.press('ArrowRight');
  assert.equal(await target.inputValue(), '11');
  await bill.getByText("Count's Rewards", { exact: true }).waitFor();
  assert.match(await bill.innerText(), /7,900/);
  assert.match(await bill.innerText(), /1 type\b/);
}));

test('copy includes the bill amounts and what is excluded', () => withCalculator(1440, async page => {
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { async writeText(text) { window.resourceBillText = text; } } });
  });
  const bill = page.getByRole('complementary', { name: 'Materials bill' });
  await bill.getByRole('button', { name: 'Copy Bill', exact: true }).click();
  await bill.getByText('Copied', { exact: true }).waitFor();
  const copied = await page.evaluate(() => window.resourceBillText);
  assert.match(copied, /Amber/);
  assert.match(copied, /4,278,700/);
  assert.match(copied, /1,136,600/);
  assert.match(copied, /3,142,100/);
  assert.match(copied, /excludes leveling EXP/i);
}));

test('clipboard failure offers a selectable bill instead of claiming success', () => withCalculator(1440, async page => {
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { async writeText() { throw new Error('denied'); } } });
  });
  const bill = page.getByRole('complementary', { name: 'Materials bill' });
  await bill.getByRole('button', { name: 'Copy Bill', exact: true }).click();
  const manual = bill.getByRole('textbox', { name: 'Manual bill' });
  await manual.waitFor();
  assert.match(await manual.inputValue(), /4,278,700/);
  assert.equal(await bill.getByText('Copied', { exact: true }).count(), 0);
}));


for (const [width, height, colorScheme, minBillWidth] of [[1024, 768, 'light', 320], [1280, 800, 'dark', 336], [1440, 900, 'dark', 384]]) {
  test('desktop keeps the complete upgrade plan and Dorra in view at ' + width + 'x' + height, () => withCalculator(width, async page => {
    await page.getByRole('button', { name: 'Collapse sidebar', exact: true }).waitFor();
    await page.waitForFunction(() => document.querySelector('#tools-navigation')?.getBoundingClientRect().width >= 236);
    const skills = page.locator('[data-resource-skill]');
    await skills.last().waitFor();
    const portrait = await page.getByRole('button', { name: 'Change Trekker: currently Amber', exact: true }).boundingBox();
    const level = await page.getByRole('heading', { name: 'Level & Breakthrough' }).boundingBox();
    assert.ok(portrait && portrait.width >= (width >= 1440 ? 156 : 127), 'desktop uses a larger full portrait');
    assert.ok(level && level.x >= portrait.x + portrait.width && level.y < portrait.y + portrait.height, 'level controls share the portrait row');
    if (width >= 1440) {
      const current = await skills.first().getByRole('button', { name: 'Increase current level for Combat Skill' }).boundingBox();
      const name = await skills.first().getByRole('heading').boundingBox();
      assert.ok(current && name && current.x - name.x < 245, 'wide skill controls stay close to their skill names');
    }
    const edges = await skills.evaluateAll(rows => rows.map(row => {
      const { top, bottom } = row.getBoundingClientRect();
      return [top, bottom];
    }));
    assert.equal(edges.length, 4);
    for (const [top, bottom] of edges) {
      assert.ok(top >= 0 && bottom <= height, 'a full skill row must be visible without scrolling (bottom: ' + Math.round(bottom) + 'px)');
    }
    assert.ok(edges.every(([top], index) => index === 0 || top > edges[index - 1][0]), 'skills are four distinct rows');
    const bill = page.getByRole('complementary', { name: 'Materials bill' });
    const total = await bill.getByText('4,278,700', { exact: true }).boundingBox();
    const rail = await bill.boundingBox();
    assert.ok(rail && rail.width >= minBillWidth, 'desktop bill should have breathing room (width: ' + Math.round(rail?.width ?? 0) + 'px)');
    const presets = page.getByRole('group', { name: 'Target level presets' }).getByRole('button');
    assert.ok(await presets.evaluateAll(buttons => buttons.every(button => button.scrollWidth <= button.clientWidth + 1)), 'target preset labels should fit');
    assert.ok(total && rail && total.y + total.height <= height && total.y - rail.y < 125, 'total should lead the desktop bill');
    for (const value of ['1,136,600', '3,142,100']) {
      const amount = await bill.getByText(value, { exact: true }).boundingBox();
      assert.ok(amount && amount.y + amount.height <= height, 'both Dorra subtotals should be visible');
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'desktop must not scroll horizontally');
  }, { height, colorScheme, expandedSidebar: true }));
}
test('the desktop portrait still switches Trekker without losing the plan', () => withCalculator(1024, async page => {
  const preset = page.getByRole('button', { name: 'Lv 60', exact: true });
  await preset.click();
  // The isolated dev preview may serve SSR markup before handlers hydrate.
  const selectedPreset = page.getByRole('button', { name: 'Lv 60', exact: true, pressed: true });
  await selectedPreset.waitFor({ timeout: 1200 }).catch(async () => {
    await preset.click();
    await selectedPreset.waitFor();
  });
  await page.getByRole('button', { name: 'Change Trekker: currently Amber', exact: true }).press('Enter');
  const picker = page.getByRole('dialog');
  await picker.getByRole('searchbox', { name: 'Search by Trekker name' }).or(picker.getByRole('textbox', { name: 'Search by Trekker name' })).fill('Kaede');
  await picker.getByRole('button').filter({ hasText: /Kaede/i }).click();
  await page.getByRole('button', { name: 'Change Trekker: currently Kaede', exact: true }).waitFor();
  assert.equal(await page.getByRole('slider', { name: 'Target level slider', exact: true }).inputValue(), '60');
  await page.locator('[data-resource-skill="combat"]').getByRole('slider').waitFor();
}));

test('material tiles use the matching StellaDB rarity artwork on desktop and in the phone bill', async () => {
  const cases = [
    ["Count's Rewards", 'M'],
    ["Count's Cellaring", 'R'],
    ["Count's Gift", 'SR'],
    ['Wrath Beauty', 'SSR'],
  ];
  for (const width of [1440, 390]) {
    await withCalculator(width, async page => {
      const bill = width < 1024
        ? page.getByRole('dialog', { name: 'Materials Bill' })
        : page.getByRole('complementary', { name: 'Materials bill' });
      if (width < 1024) await page.getByRole('button', { name: /View Bill/ }).click();
      const frames = [];
      for (const [name, rarity] of cases) {
        const item = bill.locator('.material-row').filter({ has: page.getByText(name, { exact: true }) });
        const tile = item.locator('span[aria-hidden="true"]').first();
        const css = await tile.evaluate(el => getComputedStyle(el).backgroundImage);
        assert.match(css, new RegExp('/' + rarity + '\\.avif["\\)]', 'i'), name + ' needs its ' + rarity + ' background');
        frames.push(css.match(/url\("?(.*?)"?\)/)[1]);
      }
      const dorra = await bill.getByText('Total Dorra', { exact: true }).locator('span[aria-hidden="true"]').first().evaluate(el => getComputedStyle(el).backgroundImage);
      assert.match(dorra, /\/R\.avif["\)]/i, 'Dorra uses the R background');
      assert.ok(await page.evaluate(async urls => (await Promise.all(urls.map(async url => {
        const image = new Image();
        image.src = url;
        try { await image.decode(); return image.naturalWidth > 0; } catch { return false; }
      }))).every(Boolean), frames), 'all four local backgrounds decode even with the CDN blocked');
    });
  }
});
