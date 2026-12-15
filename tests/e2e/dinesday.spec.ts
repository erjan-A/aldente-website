import { underProductionHeaders } from './csp';
import { expect, test } from './fixtures';

// DinesDay at /dinesday: since 2026-12-15 the Premiere Arcade. The page is the game's own document
// (tools/game/sync-dinesday.mjs); these tests hold what the site promises about it.

test('/dinesday is the game’s own page: one document, without the site’s header or popup', async ({ page, request }) => {
  const html = await (await request.get('/dinesday')).text();
  expect(html.match(/<!doctype html>/gi)).toHaveLength(1);
  await page.goto('/dinesday');
  await expect(page).toHaveTitle('DinesDay by Aldente AI');
  await expect(page.locator('.header, aside[aria-label="Announcement"], entry-popup')).toHaveCount(0);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://aldenteai.com/dinesday');
  await expect(page.getByRole('button', { name: 'Tap to start' })).toBeVisible();
});

test('/dinesday runs under the production Content-Security-Policy, and every file it asks for is there', async ({ page }) => {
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
  await page.goto('/dinesday');
  // Its fonts come from /dinesday and load.
  await page.evaluate(() => document.fonts.ready);
  // The start screen, the intro film (skipped), the two sides, the four games, one run.
  await page.getByRole('button', { name: 'Tap to start' }).click();
  await expect(page.locator('#film')).toBeVisible();
  await expect.poll(() => page.locator('#film').evaluate((film: HTMLVideoElement) => film.readyState)).toBeGreaterThan(1);
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(page.getByRole('heading', { name: 'Choose your side' })).toBeVisible();
  await page.locator('button.side.desert').click({ force: true });
  await expect(page.getByRole('heading', { name: 'Pick a game' })).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('#cards .card')).toHaveCount(4);
  await page.locator('.card[data-game="bag"]').click();
  await page.waitForFunction('mode === "ready"', null, { timeout: 20_000 });
  await page.locator('#stage canvas').click({ position: { x: 100, y: 300 }, force: true });
  await page.waitForFunction('mode === "play"', null, { timeout: 10_000 });
  await page.waitForLoadState('networkidle');
  const loaded = await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/["']/g, '')));
  expect(loaded).toContain('Allo');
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
