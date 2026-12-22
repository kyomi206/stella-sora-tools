import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';

const base = new URL(process.env.PATCH_PREVIEW_URL ?? 'http://127.0.0.1:35893');
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname));
let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

async function withPage(check) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.setDefaultTimeout(12_000);
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  await page.route('**/*', route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());
  const go = async p => assert.equal((await page.goto(new URL(p, base).href, { waitUntil: 'domcontentloaded' })).status(), 200);
  try { await check(page, go); assert.deepEqual(errors, []); } finally { await page.close(); }
}

test('2.3 encyclopedia links open the released Trekker, her actual portrait and signature disc', () => withPage(async (page, go) => {
  await go('/trekkers/Snowish%20Nazuna');
  await page.getByRole('heading', { name: 'Snowish Nazuna', exact: true }).first().waitFor();
  const image = page.getByRole('img', { name: /^Snowish Nazuna . Portrait$/ });
  await image.waitFor();
  await image.evaluate(img => img.decode());
  assert.ok(await image.evaluate(img => img.naturalWidth > 100));
  const link = page.locator('a[href="/discs/starlight-in-my-palm"]').first();
  await link.click();
  await page.getByRole('heading', { name: 'Starlight in My Palm', exact: true }).waitFor();
  await go('/discs/curtain-call');
  await page.getByRole('heading', { name: 'Curtain Call', exact: true }).waitFor();
  await go('/discs/welcome-back');
  await page.getByRole('heading', { name: 'Welcome Home', exact: true }).waitFor();
}));

test('the real resource picker updates Snowish Nazuna costs and the gift details list her as loved', () => withPage(async (page, go) => {
  await go('/calculator');
  await page.getByRole('button', { name: 'Change Trekker: currently Amber', exact: true }).click();
  const picker = page.getByRole('dialog');
  await picker.getByLabel('Search by Trekker name').fill('Snowish Nazuna');
  await picker.getByRole('button').filter({ hasText: 'Snowish Nazuna' }).click();
  await page.getByRole('button', { name: 'Change Trekker: currently Snowish Nazuna', exact: true }).waitFor();
  await page.getByText('Faint Wick', {exact:true}).first().waitFor();
  await go('/bond?id=166');
  await page.getByRole('button', { name: 'Change Trekker: currently Snowish Nazuna' }).waitFor();
  await page.getByRole('button', { name: 'Details for Sweet Ice Furry' }).click();
  const dialog = page.getByRole('dialog', { name: 'Sweet Ice Furry' });
  await dialog.waitFor();
  await dialog.getByAltText('Snowish Nazuna', { exact: true }).waitFor();
}));

test('start a preset and damage calculation with the released Trekker', () => withPage(async (page, go) => {
  await go('/builder?char=166');
  await page.getByText('Snowish Nazuna', { exact: true }).first().waitFor();
  await go('/damage?char=166');
  await page.getByText('Starter Trekker: Snowish Nazuna', { exact: true }).waitFor();
  await page.getByText('Snowish Nazuna', { exact: true }).first().waitFor();
}));
