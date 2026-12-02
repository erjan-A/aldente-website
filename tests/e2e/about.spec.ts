import { expect, test } from './fixtures';

test('About us opens with the claim and a pile of photos, says who we are, then why, where we are and the customers', async ({ page }) => {
  await page.goto('/company');
  await expect(page).toHaveTitle(/^About us/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Built in restaurant kitchens, for the people who run them.');
  // The team line stands right under the hero, with the seven logos.
  const crew = page.locator('.crew');
  await expect(crew.getByRole('heading', { level: 2 })).toHaveText('Restaurant operators and engineers from the best in both.');
  await expect(crew.locator('.crew__logos img')).toHaveCount(7);
  // The problem section moved here from the home page, with its three numbers.
  const problem = page.locator('.problem');
  await expect(problem.getByRole('heading', { level: 2 })).toHaveText('Delivery apps refund the guest, and the store pays, right or wrong.');
  await expect(problem.locator('dt')).toHaveCount(3);
  const read = await page.locator('main > section').evaluateAll((els) =>
    els.map((el) => ({ name: el.className.split(' ')[0], tone: [...el.classList].find((c) => c.startsWith('tone-')) })),
  );
  expect(read.map((r) => r.name)).toEqual(['page-hero', 'crew', 'problem', 'so-far', 'voices', 'careers', 'cta']);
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
