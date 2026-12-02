import { expect, test } from './fixtures';

test('About us opens with the claim and a pile of photos, says who we are, then where we are and the customers', async ({ page }) => {
  await page.goto('/company');
  await expect(page).toHaveTitle(/^About us/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Built in restaurant kitchens, for the people who run them.');
  // The team line stands right under the hero, with the seven logos.
  const crew = page.locator('.crew');
  await expect(crew.getByRole('heading', { level: 2 })).toHaveText('Restaurant operators and engineers from the best in both.');
  await expect(crew.locator('.crew__logos img')).toHaveCount(7);
  // The problem section is off this page (owner, 2026-12-02).
  await expect(page.locator('.problem')).toHaveCount(0);
  await expect(page.locator('main')).not.toContainText('Delivery apps refund the guest');
  const read = await page.locator('main > section').evaluateAll((els) =>
    els.map((el) => ({ name: el.className.split(' ')[0], tone: [...el.classList].find((c) => c.startsWith('tone-')) })),
  );
  expect(read.map((r) => r.name)).toEqual(['page-hero', 'crew', 'so-far', 'voices', 'careers', 'cta']);
  // No two neighbours share a ground.
  for (let i = 1; i < read.length; i += 1) expect(read[i]!.tone, `${read[i - 1]!.name} and ${read[i]!.name}`).not.toBe(read[i - 1]!.tone);
  await expect(page.locator('main')).not.toContainText(/Chief of Staff|tablet/i);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test('the hero shows a loose pile of photos beside the claim: every print loads, lies inside the page and has its own turn', async ({ page, isMobile }) => {
  await page.goto('/company');
  const prints = page.locator('.page-hero .pile__print');
  expect(await prints.count()).toBeGreaterThanOrEqual(5);
  // Every photo arrives: a missing file would leave an empty paper frame.
  await expect.poll(() => prints.locator('img').evaluateAll((imgs) => imgs.every((img) => (img as HTMLImageElement).complete && (img as HTMLImageElement).naturalWidth > 0))).toBe(true);
  const read = await page.evaluate(() => {
    const hero = document.querySelector('.page-hero')!.getBoundingClientRect();
    const title = document.querySelector('.page-hero h1')!.getBoundingClientRect();
    const next = document.querySelector('.crew h2')!.getBoundingClientRect();
    const pile = document.querySelector('.page-hero .pile')!.getBoundingClientRect();
    const boxes = [...document.querySelectorAll('.page-hero .pile__print')].map((el) => {
      const r = el.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, turn: getComputedStyle(el).rotate };
    });
    return { hero, title, next, pile, boxes, width: document.documentElement.clientWidth };
  });
  // Turned, each its own way; none hangs out of the window.
  expect(new Set(read.boxes.map((b) => b.turn)).size).toBe(read.boxes.length);
  for (const box of read.boxes) {
    expect(box.turn).not.toBe('none');
    expect(box.left).toBeGreaterThanOrEqual(0);
    expect(box.right).toBeLessThanOrEqual(read.width);
  }
  // The pile hangs over the hero's lower edge: one print or more crosses onto the next section, and stays
  // 16 px or more clear of that section's title.
  const lowest = Math.max(...read.boxes.map((b) => b.bottom));
  expect(lowest).toBeGreaterThan(read.hero.bottom + 8);
  expect(lowest).toBeLessThanOrEqual(read.next.top - 16);
  // A real pile: at least three pairs of prints lie on each other.
  let overlaps = 0;
  for (let i = 0; i < read.boxes.length; i += 1) {
    for (let j = i + 1; j < read.boxes.length; j += 1) {
      const a = read.boxes[i]!;
      const b = read.boxes[j]!;
      if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) overlaps += 1;
    }
  }
  expect(overlaps).toBeGreaterThanOrEqual(3);
  if (isMobile) {
    // A phone: the claim, then the pile under it.
    expect(read.pile.top).toBeGreaterThanOrEqual(read.title.bottom);
  } else {
    // A wide screen: the pile stands to the right of the claim, on the same rows.
    expect(read.pile.left).toBeGreaterThanOrEqual(read.title.right - 1);
    expect(read.pile.top).toBeLessThan(read.title.bottom);
  }
});

test('the team logos stand in full rows: one row on a wide screen, four then three on a phone, each from the grid’s first column to its last', async ({ page, isMobile }) => {
  await page.goto('/company');
  const logos = page.locator('.crew__logos img');
  await expect(logos).toHaveCount(7);
  await expect.poll(() => logos.evaluateAll((imgs) => imgs.every((img) => (img as HTMLImageElement).complete && (img as HTMLImageElement).naturalWidth > 0))).toBe(true);
  const read = await page.evaluate(() => {
    const list = document.querySelector('.crew__logos')!;
    const title = document.querySelector('.crew h2')!.getBoundingClientRect();
    const box = list.getBoundingClientRect();
    const imgs = [...list.querySelectorAll('img')].map((img) => {
      const r = img.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height, shape: (img as HTMLImageElement).naturalWidth / (img as HTMLImageElement).naturalHeight };
    });
    return { imgs, left: box.left, right: box.right, titleLeft: title.left, width: document.documentElement.clientWidth };
  });
  // Rows, by where each logo's middle stands.
  const rows: (typeof read.imgs)[] = [];
  for (const img of read.imgs) {
    const middle = (img.top + img.bottom) / 2;
    const row = rows.find((r) => Math.abs((r[0]!.top + r[0]!.bottom) / 2 - middle) < 2);
    if (row) row.push(img);
    else rows.push([img]);
  }
  expect(rows.map((row) => row.length)).toEqual(isMobile ? [4, 3] : [7]);
  // The list starts on the title's left edge.
  expect(Math.abs(read.left - read.titleLeft)).toBeLessThanOrEqual(1);
  for (const row of rows) {
    // A full row: its first logo on the list's left edge, its last on the right edge, even gaps between.
    expect(Math.abs(row[0]!.left - read.left)).toBeLessThanOrEqual(1);
    expect(Math.abs(row.at(-1)!.right - read.right)).toBeLessThanOrEqual(1);
    const gaps = row.slice(1).map((img, i) => img.left - row[i]!.right);
    for (const gap of gaps) {
      expect(gap).toBeGreaterThanOrEqual(15);
      expect(Math.abs(gap - gaps[0]!)).toBeLessThanOrEqual(1.5);
    }
  }
  for (const img of read.imgs) {
    // No logo is squeezed out of its own shape, and none leaves the window.
    expect(Math.abs(img.width / img.height - img.shape) / img.shape).toBeLessThan(0.04);
    expect(img.left).toBeGreaterThanOrEqual(0);
    expect(img.right).toBeLessThanOrEqual(read.width);
    expect(img.height).toBeGreaterThanOrEqual(12);
  }
});

test('the header reads Products, Solutions, About us, Pricing, and Solutions opens the three team pages', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The desktop header');
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Main' });
  await expect(nav.locator('.nav__top')).toHaveText(['Products', 'Solutions', 'About us', 'Pricing']);
  await nav.getByRole('button', { name: 'Solutions' }).click();
  const solutions = nav.locator('#nav-solutions a');
  await expect(solutions).toHaveText([/Operations/, /HR/, /Delivery/]);
  await expect(solutions.first()).toBeVisible();
  expect(await solutions.evaluateAll((links) => links.map((a) => a.getAttribute('href')))).toEqual(['/solutions/operations', '/solutions/hr', '/solutions/delivery']);
  await expect(nav.getByRole('link', { name: 'About us' })).toHaveAttribute('href', '/company');
  await expect(nav.getByRole('link', { name: 'Security' })).toHaveCount(0);
});
