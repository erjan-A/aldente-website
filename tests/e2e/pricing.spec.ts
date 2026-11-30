import { expect, test } from './fixtures';
import { ROUTES } from './routes';

const PLANS = ['Aldente Tab', 'Aldente Verify + Dispute', 'Aldo', 'Aldente MCP/API', 'Enterprise'];

test.describe('plans', () => {
  test('lists a plan for each set of products and Enterprise, each with a way to start', async ({ page }) => {
    await page.goto('/pricing');
    for (const name of PLANS) {
      // Plan names are h3 under a hidden "Plans" h2, as on the home preview.
      await expect(page.getByRole('heading', { level: 3, name, exact: true })).toBeVisible();
    }
    await expect(page.locator('.plans .btn')).toHaveCount(PLANS.length);
    await expect(page.getByText('Most chosen')).toHaveCount(0);
    // Aldo is a plan of its own now: nothing on the page says it comes with another plan.
    await expect(page.getByText(/Aldo comes with|Aldo\s+included|Aldente Playbooks/)).toHaveCount(0);
  });

  test('fills every row of the grid: three plans, then two, and one column on a phone', async ({ page, isMobile }) => {
    await page.goto('/pricing');
    const grid = (await page.locator('.plans__grid').boundingBox())!;
    const cards = await page.locator('.plan').evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect();
        return { left: r.left, right: r.right, top: Math.round(r.top + scrollY), height: r.height };
      }),
    );
    const rows = [...new Set(cards.map((c) => c.top))].map((top) => cards.filter((c) => c.top === top));
    expect(rows.map((row) => row.length)).toEqual(isMobile ? [1, 1, 1, 1, 1] : [3, 2]);
    for (const row of rows) {
      // No card stands alone beside a gap, and the cards of a row share one height.
      expect(Math.abs(row[0]!.left - grid.x)).toBeLessThan(1);
      expect(Math.abs(row.at(-1)!.right - (grid.x + grid.width))).toBeLessThan(1);
      for (const card of row) expect(Math.abs(card.height - row[0]!.height)).toBeLessThan(1);
    }
  });

  test('shows no prices anywhere on the site', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Copy is the same on every device.');
    for (const route of ROUTES) {
      await page.goto(route);
      const text = await page.locator('body').innerText();
      expect(text, route).not.toMatch(/per location \/ month|per location a month|\$(150|200|300)\b/);
    }
  });
});
