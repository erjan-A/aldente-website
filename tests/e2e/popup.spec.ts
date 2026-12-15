import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { POPUP } from '../../src/data/popup';
import { underProductionHeaders } from './csp';
import { expect, test } from './fixtures';

// The entry popup greets a visitor for a few days and stops by itself (POPUP in src/data/popup.ts): now the
// game DinesDay, with its intro as a silent clip. The visitor's clock decides, so each test picks the moment.
test.use({ popup: true });

const popup = 'entry-popup dialog';
const [from, until] = [Date.parse(POPUP!.from), Date.parse(POPUP!.until)];
const inside = new Date((from + until) / 2);

/** Long enough for the popup to have opened, had it been due. */
const settle = (page: Page) => page.waitForTimeout(1600);

test('inside its days it greets the visitor with the game’s intro, a title, one line and one action', async ({ page, browserName }) => {
  await page.clock.setFixedTime(inside);
  await page.goto('/');
  const dialog = page.locator(popup);
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAccessibleName(POPUP!.label);
  // It never opens as an empty frame: the still is there with it.
  expect(await dialog.locator('img').evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBeGreaterThan(0);
  await expect(dialog.getByRole('heading', { name: POPUP!.title })).toBeVisible();
  await expect(dialog.getByText(POPUP!.line)).toBeVisible();
  // One action for the keyboard and a screen reader, after Close.
  await expect(dialog.getByRole('link')).toHaveCount(1);
  await expect(dialog.getByRole('link', { name: 'Play now' })).toHaveAttribute('href', '/dinesday');
  // Focus is on the popup itself; Tab reaches Close, then the action.
  await expect(dialog).toBeFocused();
  // Safari moves focus to buttons and links with Option and Tab, unless the visitor set it otherwise.
  const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab';
  await page.keyboard.press(tab);
  await expect(dialog.getByRole('button', { name: 'Close' })).toBeFocused();
  await page.keyboard.press(tab);
  await expect(dialog.getByRole('link', { name: 'Play now' })).toBeFocused();
  // It fits the screen, with nothing past the edge and nothing to scroll.
  const box = (await dialog.boundingBox())!;
  const view = page.viewportSize()!;
  expect(box.x).toBeGreaterThanOrEqual(12);
  expect(box.x + box.width).toBeLessThanOrEqual(view.width - 12);
  expect(box.y).toBeGreaterThanOrEqual(12);
  expect(box.y + box.height).toBeLessThanOrEqual(view.height - 12);
  expect(await dialog.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  for (const control of [dialog.getByRole('button', { name: 'Close' }), dialog.getByRole('link', { name: 'Play now' })]) {
    expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
});

test('the intro plays by itself, silent, over its still, and holds when the popup closes', async ({ page }) => {
  await page.clock.setFixedTime(inside);
  await page.goto('/');
  const dialog = page.locator(popup);
  await expect(dialog).toBeVisible();
  const video = dialog.locator('video');
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime), { timeout: 15_000 }).toBeGreaterThan(0.2);
  expect(await video.evaluate((v: HTMLVideoElement) => [v.muted, v.loop, v.paused, v.controls])).toEqual([true, true, false, false]);
  await expect(video).toHaveCSS('opacity', '1');
  // The still and the clip fill one shape, four to five on a tall enough screen.
  const [art, clip] = [(await dialog.locator('.popup__art').boundingBox())!, (await video.boundingBox())!];
  expect(Math.abs(clip.width - art.width)).toBeLessThan(1);
  expect(Math.abs(clip.height - art.height)).toBeLessThan(1);
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(dialog).toBeHidden();
  // The dialog reports its closing a moment later; the clip holds then.
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
});

test('with reduced motion the still stays and the clip is never fetched', async ({ page, browserName }) => {
  // WebKit on Linux (the GitHub check) asks for a clip in spite of preload="none". Safari on a Mac and an
  // iPhone does not, and this test holds there (WebKit on macOS).
  test.skip(browserName === 'webkit' && process.platform === 'linux', 'WebKit on Linux fetches a clip with preload="none"');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.setFixedTime(inside);
  const clips: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/media/dinesday-intro')) clips.push(request.url());
  });
  await page.goto('/');
  await expect(page.locator(popup)).toBeVisible();
  await page.waitForTimeout(800);
  expect(clips).toEqual([]);
  await expect(page.locator(`${popup} video`)).toHaveCSS('opacity', '0');
});

test('"Play now" and the clip both open the game', async ({ page }) => {
  await page.clock.setFixedTime(inside);
  await page.goto('/');
  await page.locator(popup).getByRole('link', { name: 'Play now' }).click();
  await expect(page).toHaveURL(/\/dinesday$/);
  await expect(page).toHaveTitle('DinesDay by Aldente AI');

  await page.goto('/pricing');
  await page.evaluate(() => sessionStorage.clear());
  await page.reload();
  await page.locator(`${popup} .popup__art`).click();
  await expect(page).toHaveURL(/\/dinesday$/);
});

test('it closes from its button, from Escape and from a click beside it, and the page is back', async ({ page }) => {
  test.setTimeout(60_000);
  await page.clock.setFixedTime(inside);
  const dialog = page.locator(popup);
  const closers = [
    () => dialog.getByRole('button', { name: 'Close' }).click(),
    () => page.keyboard.press('Escape'),
    () => page.mouse.click(6, 6),
  ];
  await page.goto('/pricing');
  for (const close of closers) {
    await expect(dialog).toBeVisible();
    await close();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('link', { name: /Book a (live )?demo/ }).first()).toBeVisible();
    // A new visit for the next way of closing.
    await page.evaluate(() => sessionStorage.clear());
    await page.reload();
  }
});

test('it shows once per visit: the next pages stay clear, a new visit sees it again', async ({ page, context }) => {
  await page.clock.setFixedTime(inside);
  await page.goto('/');
  const dialog = page.locator(popup);
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Close' }).click();
  for (const route of ['/pricing', '/']) {
    await page.goto(route);
    await settle(page);
    await expect(dialog, route).toBeHidden();
  }
  // Another tab opened by hand is another visit.
  const next = await context.newPage();
  await next.clock.setFixedTime(inside);
  await next.goto('/pricing');
  await expect(next.locator(popup)).toBeVisible();
});

test('it never covers the booking page', async ({ page }) => {
  await page.clock.setFixedTime(inside);
  await page.goto('/demo');
  await settle(page);
  await expect(page.locator(popup)).toBeHidden();
  // The visit has not used it up: the next page shows it.
  await page.goto('/');
  await expect(page.locator(popup)).toBeVisible();
});

for (const [when, moment] of [
  ['before its first moment', new Date(from - 1000)],
  ['in its last minute (Monday 21 December, 07:59 in Almaty) it still shows:', new Date(until - 60_000)],
  ['from its last moment, with no new deploy', new Date(until)],
  ['long after', new Date(until + 90 * 86_400_000)],
] as const) {
  const shows = moment.getTime() >= from && moment.getTime() < until;
  test(`${when} ${shows ? 'the popup' : 'nothing pops up'}`, async ({ page }) => {
    await page.clock.setFixedTime(moment);
    await page.goto('/');
    await settle(page);
    if (shows) return void (await expect(page.locator(popup)).toBeVisible());
    await expect(page.locator(popup)).toBeHidden();
    // Its still was never fetched either.
    expect(await page.locator(`${popup} img`).evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(false);
  });
}

test.describe('on a first visit, with the cookie question still open', () => {
  test.use({ consent: false });

  test('the popup comes first and the cookie choice is still there after it', async ({ page }) => {
    await page.clock.setFixedTime(inside);
    await page.goto('/');
    const dialog = page.locator(popup);
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Close' }).click();
    await page.getByRole('button', { name: 'Reject all' }).click();
    await expect(page.getByRole('button', { name: 'Reject all' })).toBeHidden();
  });
});

test('the open popup has no serious accessibility violations', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.setFixedTime(inside);
  await page.goto('/pricing');
  await expect(page.locator(popup)).toBeVisible();
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  const serious = results.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(', ')}`);
  expect(serious).toEqual([]);
});

test('the popup and its clip run under the production Content-Security-Policy', async ({ page }) => {
  await page.clock.setFixedTime(inside);
  const refused = await underProductionHeaders(page);
  await page.goto('/pricing');
  await expect(page.locator(popup)).toBeVisible();
  await expect.poll(() => page.locator(`${popup} video`).evaluate((v: HTMLVideoElement) => v.currentTime), { timeout: 15_000 }).toBeGreaterThan(0.2);
  expect(await refused()).toEqual([]);
});
