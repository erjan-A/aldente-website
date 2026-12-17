import { underProductionHeaders } from './csp';
import { expect, test } from './fixtures';

// DinesDay at /dinesday: since 2026-12-15 the Premiere Arcade. The pages are the game's own documents
// (tools/game/sync-dinesday.mjs), /dinesday in English and /dinesday/ru in Russian; these tests hold what the
// site promises about them. The test browser asks for English unless a test says otherwise.

const EDITIONS = [
  { route: '/dinesday', lang: 'en', title: 'DinesDay by Aldente AI', start: 'Tap to start', skip: 'Skip', sides: 'Choose your side', games: 'Pick a game' },
  { route: '/dinesday/ru', lang: 'ru', title: 'DinesDay от Aldente AI', start: 'Начать', skip: 'Пропустить', sides: 'Выбери сторону', games: 'Выбери игру' },
] as const;

for (const edition of EDITIONS) {
test(`${edition.route} is the game’s own page: one document, in its language, without the site’s header or popup`, async ({ page, request }) => {
  const html = await (await request.get(edition.route)).text();
  expect(html.match(/<!doctype html>/gi)).toHaveLength(1);
  await page.goto(edition.route);
  expect(new URL(page.url()).pathname).toBe(edition.route);
  await expect(page).toHaveTitle(edition.title);
  await expect(page.locator('html')).toHaveAttribute('lang', edition.lang);
  await expect(page.locator('.header, aside[aria-label="Announcement"], entry-popup')).toHaveCount(0);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://aldenteai.com${edition.route}`);
  await expect(page.getByRole('button', { name: edition.start })).toBeVisible();
});

test(`${edition.route} runs under the production Content-Security-Policy, and every file it asks for is there`, async ({ page }) => {
  test.setTimeout(90_000);
  const refused = await underProductionHeaders(page);
  const missing: string[] = [];
  const errors: string[] = [];
  const asked = new Set<string>();
  page.on('pageerror', (error) => errors.push(String(error)));
  page.on('response', (response) => {
    const { pathname } = new URL(response.url());
    asked.add(pathname);
    if (response.status() >= 400) missing.push(`${response.status()} ${pathname}`);
  });
  await page.goto(edition.route);
  // Its fonts come from /dinesday and load.
  await page.evaluate(() => document.fonts.ready);
  // The start screen, the intro film (skipped), the two sides, the four games, one run.
  await page.getByRole('button', { name: edition.start }).click();
  await expect(page.locator('#film')).toBeVisible();
  await expect.poll(() => page.locator('#film').evaluate((film: HTMLVideoElement) => film.readyState)).toBeGreaterThan(1);
  await page.getByRole('button', { name: edition.skip }).click();
  await expect(page.getByRole('heading', { name: edition.sides })).toBeVisible();
  await page.locator('button.side.desert').click({ force: true });
  await expect(page.getByRole('heading', { name: edition.games })).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('#cards .card')).toHaveCount(4);
  await page.locator('.card[data-game="bag"]').click();
  await page.waitForFunction('mode === "ready"', null, { timeout: 20_000 });
  await page.locator('#stage canvas').click({ position: { x: 100, y: 300 }, force: true });
  await page.waitForFunction('mode === "play"', null, { timeout: 10_000 });
  await page.waitForLoadState('networkidle');
  const loaded = await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family.replace(/["']/g, '')} ${f.unicodeRange.startsWith('U+401') ? 'Russian' : 'Latin'}`));
  expect(loaded).toContain('Allo Latin');
  // The Russian letters of both fonts come only to the Russian page, and they do come: no letter is drawn in a system font.
  const russian = loaded.filter((face) => face.endsWith('Russian')).sort();
  expect(russian).toEqual(edition.lang === 'ru' ? ['Allo Russian', 'Pop Russian'] : []);
  expect([...asked].filter((path) => path.includes('cyrillic')).sort()).toEqual(edition.lang === 'ru' ? ['/dinesday/allo-round-cyrillic.woff2', '/dinesday/allo-sharp-cyrillic.woff2'] : []);
  if (edition.lang === 'ru') {
    // No English is left on the Russian screens: the page, the menu and the game's own lines.
    await page.locator('#pause').click();
    await expect(page.locator('#panel h2')).toHaveText('Пауза');
    const seen = await page.evaluate(() => [...document.querySelectorAll('#panel, #home, #duel')].map((part) => (part as HTMLElement).innerText).join(' '));
    expect(seen.replace(/Premiere Arcade|VS/g, '')).not.toMatch(/[A-Za-z]{3,}/);
  }
  // Pictures, sound and the film are asked for from /dinesday and arrive.
  expect([...asked].filter((path) => path.startsWith('/dinesday/art/')).length).toBeGreaterThan(3);
  expect([...asked].filter((path) => path.startsWith('/dinesday/snd/')).length).toBeGreaterThan(3);
  expect([...asked]).toContain('/dinesday/collision.mp4');
  // Nothing was asked for outside the game's folder by a relative address.
  expect([...asked].filter((path) => !path.startsWith('/dinesday') && path !== '/favicon.svg')).toEqual([]);
  expect(missing).toEqual([]);
  expect(errors).toEqual([]);
  expect(await refused()).toEqual([]);
});
}

test('/dinesday: a shared score names aldenteai.com, and the result screen leads to the site', async ({ page }) => {
  await page.goto('/dinesday?game=tray&world=doom');
  await page.waitForFunction('mode === "ready"', null, { timeout: 20_000 });
  await page.evaluate('g.score = 7; end()');
  const share = page.locator('#toX');
  await expect(share).toBeVisible();
  const href = (await share.getAttribute('href'))!;
  expect(href.startsWith('https://x.com/intent/')).toBe(true);
  expect(decodeURIComponent(href)).toContain('https://aldenteai.com/dinesday?');
  for (const link of [share, page.locator('#by')]) await expect(link).toHaveAttribute('rel', /noopener/);
  await expect(page.locator('#by')).toHaveAttribute('href', /^https:\/\/aldenteai\.com\/\?utm_source=/);
});

test('/dinesday: a made-up game or number in the address does no harm', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  page.on('dialog', (dialog) => {
    errors.push(`dialog: ${dialog.message()}`);
    void dialog.dismiss();
  });
  for (const query of ['?game=<img src=x onerror=alert(1)>&world=<b>x</b>&beat=<svg onload=alert(1)>', '?game=tray&beat=-5', '?game=bag&world=spice&beat=1e99', '?game=toss']) {
    await page.goto(`/dinesday${query}`);
    await page.waitForTimeout(600);
    expect(await page.locator('img[src="x"], svg[onload], b:text-is("x")').count(), query).toBe(0);
  }
  expect(errors).toEqual([]);
});

test('/dinesday/ru: a shared score is written in Russian and leads back to the Russian page', async ({ page }) => {
  await page.goto('/dinesday/ru?game=bag&world=spice');
  await page.waitForFunction('mode === "ready"', null, { timeout: 20_000 });
  await page.evaluate('g.score = 5; g.packed = 12; end()');
  await expect(page.locator('#panel h2')).toHaveText('5 пакетов');
  await expect(page.locator('#panel')).toContainText('Собрано блюд · 12');
  const href = decodeURIComponent((await page.locator('#toX').getAttribute('href'))!);
  expect(href).toContain('Мой счёт в игре «Собери пакет · Спайс»: 5 пакетов. Побьёшь?');
  expect(href).toContain('https://aldenteai.com/dinesday/ru?game=bag&world=spice&beat=5');
});

test.describe('/dinesday: which language opens', () => {
  const where = (url: string) => new URL(url).pathname + new URL(url).search;

  test('an English browser stays on /dinesday', async ({ page }) => {
    await page.goto('/dinesday?utm_source=linkedin');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByRole('button', { name: 'Tap to start' })).toBeVisible();
    expect(where(page.url())).toBe('/dinesday?utm_source=linkedin');
  });

  test('/dinesday?lang=ru opens the Russian game from any browser, and /dinesday/ru?lang=en the English one', async ({ page }) => {
    await page.goto('/dinesday?lang=ru&utm_source=x');
    await expect(page).toHaveURL(/\/dinesday\/ru\?utm_source=x$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
    // The choice is remembered: the English address leads to Russian now.
    await page.goto('/dinesday');
    await expect(page).toHaveURL(/\/dinesday\/ru$/);
    await page.goto('/dinesday/ru?lang=en');
    await expect(page).toHaveURL(/\/dinesday$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await page.goto('/dinesday');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });

  test('the Russian page is a fixed address: an English browser that opens it stays', async ({ page }) => {
    await page.goto('/dinesday/ru');
    await expect(page.getByRole('button', { name: 'Начать' })).toBeVisible();
    expect(where(page.url())).toBe('/dinesday/ru');
  });

  test.describe('a browser that asks for Russian', () => {
    test.use({ locale: 'ru-RU' });

    test('is sent to /dinesday/ru, with its campaign tags and a challenge link kept', async ({ page }) => {
      await page.goto('/dinesday?utm_source=linkedin&utm_campaign=dinesday');
      await expect(page).toHaveURL(/\/dinesday\/ru\?utm_source=linkedin&utm_campaign=dinesday$/);
      await expect(page).toHaveTitle('DinesDay от Aldente AI');
      await expect(page.getByRole('button', { name: 'Начать' })).toBeVisible();
      // The English page is not left in the history: Back leaves the game.
      await page.goBack();
      expect(page.url()).toBe('about:blank');
      await page.goto('/dinesday?game=grill&world=doom&beat=9');
      await expect(page).toHaveURL(/\/dinesday\/ru\?game=grill&world=doom&beat=9$/);
      await page.waitForFunction('mode === "ready"', null, { timeout: 20_000 });
      await expect(page.locator('#score')).toContainText('Цель 9');
    });

    test('can still ask for English with /dinesday?lang=en, and is not sent away on the next visit', async ({ page }) => {
      await page.goto('/dinesday?lang=en&utm_source=x');
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
      // The choice leaves the address; the campaign tag stays.
      expect(where(page.url())).toBe('/dinesday?utm_source=x');
      await page.goto('/dinesday');
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
      expect(where(page.url())).toBe('/dinesday');
    });
  });

  test.describe('a browser that lists Kazakh, then Russian, then English', () => {
    test.use({ locale: 'kk-KZ' });

    test('gets Russian: the first of the two languages the game speaks decides', async ({ page }) => {
      await page.addInitScript(() => Object.defineProperty(navigator, 'languages', { get: () => ['kk-KZ', 'ru', 'en-US'] }));
      await page.goto('/dinesday');
      await expect(page).toHaveURL(/\/dinesday\/ru$/);
    });

    test('stays on English when it lists neither', async ({ page }) => {
      await page.addInitScript(() => Object.defineProperty(navigator, 'languages', { get: () => ['kk-KZ'] }));
      await page.goto('/dinesday');
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
      expect(where(page.url())).toBe('/dinesday');
    });
  });
});
