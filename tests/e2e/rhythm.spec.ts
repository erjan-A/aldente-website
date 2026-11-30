import sharp from 'sharp';
import { expect, test } from './fixtures';

/** Space and size: the hero breathes, sections sit a clear step apart, and no figure outgrows its heading. */
test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('the hero has air between its parts: the words over the film on a phone, beside it on a desktop', async ({ page, isMobile }) => {
  const gaps = await page.evaluate(() => {
    const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
    const [hero, copy, title, lead, actions, media, logos] = ['.hero', '.hero__copy', '.hero__title', '.hero__lead', '.hero__actions', '.hero .hm', '.marquee'].map(box);
    return {
      above: Math.round(copy!.top - hero!.top),
      below: Math.round(hero!.bottom - Math.max(copy!.bottom, media!.bottom)),
      titleToLead: Math.round(lead!.top - title!.bottom),
      leadToActions: Math.round(actions!.top - lead!.bottom),
      actionsToMedia: Math.round(media!.top - actions!.bottom),
      mediaTop: Math.round(media!.top),
      beside: media!.left >= copy!.right,
      offCentre: Math.abs((copy!.top + copy!.bottom) / 2 - (media!.top + media!.bottom) / 2),
      heroBottom: Math.round(hero!.bottom),
      logosBottom: Math.round(logos!.bottom),
    };
  });
  const screen = page.viewportSize()!.height;
  expect(gaps.titleToLead).toBeGreaterThanOrEqual(24);
  // The film still starts on the first screen.
  expect(gaps.mediaTop).toBeLessThan(screen);
  if (isMobile) {
    // The words stand centred over the film. Nothing stands above the headline, so the air above it is the hero's own.
    expect(gaps.beside).toBe(false);
    expect(gaps.above).toBeGreaterThanOrEqual(56);
    expect(gaps.leadToActions).toBeGreaterThanOrEqual(28);
    expect(gaps.actionsToMedia).toBeGreaterThanOrEqual(48);
  } else {
    // The split (owner's pick, 2026-11-27): the words at the start of the row, the film beside them, both
    // centred on one line, with the same air above and below.
    expect(gaps.beside).toBe(true);
    expect(gaps.offCentre).toBeLessThanOrEqual(1);
    expect(gaps.above).toBeGreaterThanOrEqual(64);
    expect(gaps.above).toBeLessThanOrEqual(96);
    expect(Math.abs(gaps.above - gaps.below)).toBeLessThanOrEqual(1);
    // The headline, the lines and the button stand one step apart.
    expect(gaps.leadToActions).toBe(gaps.titleToLead);
    expect(gaps.leadToActions).toBeLessThanOrEqual(32);
    // The whole hero and the customer logos under it fit the first screen.
    expect(gaps.heroBottom).toBeLessThan(screen);
    expect(gaps.logosBottom).toBeLessThanOrEqual(screen);
  }
});

test('sections sit a clear step apart, and a heading has room above its content', async ({ page, isMobile }) => {
  const space = await page.evaluate(() => {
    const section = document.querySelector('#integrations')!;
    const inner = section.querySelector('.stack__inner')!;
    return { pad: parseFloat(getComputedStyle(section).paddingTop), gap: parseFloat(getComputedStyle(inner).rowGap) };
  });
  expect(space.pad).toBeGreaterThanOrEqual(isMobile ? 72 : 128);
  expect(space.gap).toBeGreaterThanOrEqual(isMobile ? 40 : 56);
});

test('no figure is set larger than a section heading', async ({ page }) => {
  const sizes = await page.evaluate(() => {
    const size = (selector: string) => [...document.querySelectorAll(selector)].map((el) => parseFloat(getComputedStyle(el).fontSize));
    return { heading: size('#results-title')[0]!, figures: size('.tile__value b') };
  });
  expect(sizes.figures.length).toBeGreaterThanOrEqual(3);
  for (const figure of sizes.figures) expect(figure).toBeLessThan(sizes.heading);
  // One size for every figure: none shouts over the others.
  expect(new Set(sizes.figures).size).toBe(1);
});

test('the integrations are a title and one field of logo tiles: three rows of six on a desktop, one screen tall', async ({ page, isMobile }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const field = await page.evaluate(() => {
    const rect = (el: Element) => el.getBoundingClientRect();
    const section = document.querySelector('#integrations')!;
    const tiles = [...section.querySelectorAll('.shelf__plane > li')].map(rect);
    const rows = [...new Set(tiles.map((t) => Math.round(t.top)))].sort((a, b) => a - b);
    const widths = rows.map((top) => {
      const row = tiles.filter((t) => Math.round(t.top) === top);
      return Math.round(Math.max(...row.map((t) => t.right)) - Math.min(...row.map((t) => t.left)));
    });
    return {
      height: Math.round(rect(section).height),
      rows: rows.length,
      perRow: tiles.filter((t) => Math.round(t.top) === rows[0]).length,
      widths,
      // The field stays inside the screen: no tile is cut off at a side.
      left: Math.min(...tiles.map((t) => t.left)),
      right: window.innerWidth - Math.max(...tiles.map((t) => t.right)),
      smallest: Math.min(...tiles.map((t) => t.width)),
      // The field ends inside the section: its last row does not run into the next section.
      below: rect(section).bottom - Math.max(...tiles.map((t) => t.bottom)),
    };
  });
  // Each row is drawn wider than the one behind it: the plane comes toward the visitor.
  for (let i = 1; i < field.widths.length; i++) expect(field.widths[i]).toBeGreaterThan(field.widths[i - 1]!);
  expect(field.left).toBeGreaterThanOrEqual(8);
  expect(field.right).toBeGreaterThanOrEqual(8);
  expect(field.below).toBeGreaterThanOrEqual(24);
  if (isMobile) {
    expect(field.perRow).toBe(2);
    expect(field.rows).toBe(9);
    expect(field.smallest).toBeGreaterThanOrEqual(104);
    expect(field.height).toBeLessThan(1100);
  } else {
    expect(field.perRow).toBe(6);
    expect(field.rows).toBe(3);
    expect(field.smallest).toBeGreaterThanOrEqual(140);
    // The whole section, with its space above and below, fits one screen.
    expect(field.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  }
});

test('the closing band is short: its title, one line and one button', async ({ page, isMobile }) => {
  const band = page.locator('.cta');
  await band.scrollIntoViewIfNeeded();
  await expect(band.getByRole('link')).toHaveText(['Book a live demo']);
  const height = (await band.boundingBox())!.height;
  expect(height).toBeLessThan(isMobile ? 520 : 500);
});

test('the footer is one compact ruled grid', async ({ page, isMobile }) => {
  const footer = page.locator('footer.footer');
  await footer.scrollIntoViewIfNeeded();
  const layout = await footer.evaluate((el) => {
    const top = (node: Element) => Math.round(node.getBoundingClientRect().top);
    const columns = [...el.querySelectorAll('.footer__cols > div')];
    const links = [...el.querySelectorAll('.footer__grid a')].map((a) => Math.round(a.getBoundingClientRect().height));
    return {
      height: Math.round(el.getBoundingClientRect().height),
      brandTop: top(el.querySelector('.footer__brand')!),
      columnTops: columns.map(top),
      ruled: columns.every((c) => parseFloat(getComputedStyle(c).borderLeftWidth) === 1 || parseFloat(getComputedStyle(c).borderTopWidth) === 1),
      links,
    };
  });
  if (isMobile) {
    // Two columns a row, and every link a full touch target.
    expect(new Set(layout.columnTops).size).toBe(2);
    expect(Math.min(...layout.links)).toBeGreaterThanOrEqual(44);
    // Five products take three rows of links on a phone, one row more than four did: the limit is the old
    // 800 px plus that one 44 px row.
    expect(layout.height).toBeLessThan(844);
  } else {
    // The brand cell and the four columns stand on one line.
    expect(new Set([layout.brandTop, ...layout.columnTops]).size).toBe(1);
    expect(layout.height).toBeLessThan(560);
  }
  expect(layout.ruled).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test('the hero glow fades out at its edges in this browser: its mask is a declaration the browser accepts', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('load');
  const mask = await page.evaluate(() => {
    // The layer the glow is drawn into (made by hand here, so the check does not depend on WebGL).
    const layer = document.createElement('div');
    layer.className = 'hb__layer';
    document.querySelector('hero-backdrop')!.append(layer);
    const style = getComputedStyle(layer);
    const value = style.getPropertyValue('mask-image') || style.getPropertyValue('-webkit-mask-image');
    layer.remove();
    return value;
  });
  expect(mask).toContain('radial-gradient');
});

test('the hero copy has its own ground over the glow: a declaration the browser accepts', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('load');
  const ground = await page.evaluate(() => getComputedStyle(document.querySelector('hero-backdrop')!, '::after').backgroundImage);
  expect(ground).toContain('radial-gradient');
  // And the hero itself stands on the burning orange surface, like the other orange sections.
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('.hero')!).backgroundImage)).toContain('gradient');
});

test('white text on the orange hero keeps its contrast against what is painted behind it', async ({ page }) => {
  // The settled picture: one still frame of the glow (or the plain ground where WebGL is off).
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.waitForLoadState('load');
  await page.waitForTimeout(1200);
  // With reduced motion the film stands on its first shot, which is in no chapter: every name in the bar is
  // white words on the hero's own ground (no chapter carries the white pill).
  await expect(page.locator('.hm__chip.is-on')).toHaveCount(0);
  const boxes = await page.evaluate(() =>
    ['.hero__title', '.hero__lead', '.hm__chip'].flatMap((selector) =>
      [...document.querySelectorAll(selector)].map((el) => {
        const r = el.getBoundingClientRect();
        const [red, green, blue, alpha = 1] = getComputedStyle(el).color.match(/[\d.]+/g)!.map(Number);
        return { selector, x: Math.max(0, Math.floor(r.x)), y: Math.floor(r.y), w: Math.floor(r.width), h: Math.floor(r.height), ink: [red!, green!, blue!], alpha };
      }),
    ),
  );
  // The headline, the two lines and the five chapter names.
  expect(boxes.map((box) => box.selector)).toEqual(['.hero__title', '.hero__lead', '.hm__chip', '.hm__chip', '.hm__chip', '.hm__chip', '.hm__chip']);
  await page.addStyleTag({ content: '.hero__copy, .hero__copy *, .hm__bar, .hm__bar * { color: transparent !important; } ' });
  // The whole hero, from the top of the page: on a short phone the film's bar ends under the first screen.
  const hero = await page.evaluate(() => Math.ceil(document.querySelector('.hero')!.getBoundingClientRect().bottom));
  const shot = await page.screenshot({ fullPage: true, clip: { x: 0, y: 0, width: page.viewportSize()!.width, height: hero } });
  const { data, info } = await sharp(shot).raw().toBuffer({ resolveWithObject: true });
  const scale = info.width / page.viewportSize()!.width;
  const channel = (c: number) => (c / 255 <= 0.03928 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
  const luminance = ([r, g, b]: number[]) => 0.2126 * channel(r!) + 0.7152 * channel(g!) + 0.0722 * channel(b!);
  for (const box of boxes) {
    const ratios: number[] = [];
    for (let y = box.y; y < box.y + box.h; y += 3) {
      for (let x = box.x; x < Math.min(page.viewportSize()!.width, box.x + box.w); x += 3) {
        const i = (Math.floor(y * scale) * info.width + Math.floor(x * scale)) * info.channels;
        const ground = [data[i]!, data[i + 1]!, data[i + 2]!];
        const ink = box.ink.map((c, n) => c * box.alpha + ground[n]! * (1 - box.alpha));
        const [light, dark] = [luminance(ink), luminance(ground)].sort((a, b) => b - a);
        ratios.push((light! + 0.05) / (dark! + 0.05));
      }
    }
    ratios.sort((a, b) => a - b);
    // The 2nd percentile, so film grain in the glow does not decide it. The headline is large text (3:1).
    const low = ratios[Math.floor(ratios.length * 0.02)]!;
    expect(low, box.selector).toBeGreaterThanOrEqual(box.selector === '.hero__title' ? 3 : 4.5);
  }
});

test('the customer result cards are three equal, compact cards', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The cards stack on a phone.');
  await page.goto('/');
  const cards = await page.locator('#results .tile').evaluateAll((els) => els.map((el) => el.getBoundingClientRect()).map((r) => ({ width: Math.round(r.width), height: Math.round(r.height), top: Math.round(r.top) })));
  expect(cards).toHaveLength(3);
  expect(new Set(cards.map((c) => c.width)).size).toBe(1);
  expect(new Set(cards.map((c) => c.top)).size).toBe(1);
  expect(new Set(cards.map((c) => c.height)).size).toBe(1);
  expect(cards[0]!.height).toBeLessThanOrEqual(480);
});

test('the chapter bar under the hero film is one plain row: 32 px tall, 44 px tap targets, fitted to the player’s width', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('load');
  // On a short phone the bar starts under the first screen: bring it in, so a tap can be tried on it.
  await page.locator('.hero .hm__bar').evaluate((row) => row.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const bar = await page.evaluate(() => {
    const rect = (el: Element) => el.getBoundingClientRect();
    const player = document.querySelector('.hero .hm')!;
    const row = rect(player.querySelector('.hm__bar')!);
    const chips = [...player.querySelectorAll('.hm__chip')];
    const film = rect(player.querySelector('video')!);
    // A tap within 44 px of height, over a name, lands on that name.
    const hit = (chip: Element, y: number) => document.elementFromPoint(rect(chip).left + rect(chip).width / 2, y)?.closest('.hm__chip') === chip;
    const shown = (selector: string) => getComputedStyle(player.querySelector(selector)!).display !== 'none';
    const toggle = rect(player.querySelector('.hm__toggle')!);
    return {
      width: rect(player).width,
      height: row.height,
      under: Math.round(row.top - film.bottom),
      rows: new Set(chips.map((chip) => Math.round(rect(chip).top))).size,
      heights: [...new Set(chips.map((chip) => rect(chip).height))],
      inside: chips.every((chip) => rect(chip).left >= row.left && rect(chip).right <= row.right),
      apart: chips.every((chip, i) => i === 0 || rect(chip).left >= rect(chips[i - 1]!).right),
      targets: chips.every((chip) => hit(chip, rect(chip).top - 5) && hit(chip, rect(chip).bottom + 5)),
      type: [...new Set(chips.map((chip) => getComputedStyle(chip).fontSize))],
      pause: shown('.hm__toggle'),
      pauseSize: [toggle.width, toggle.height],
      setNames: shown('.hm__set-name'),
      // Plain words: no capsule around the row, no line under it, no icon or dot in a name.
      plain:
        getComputedStyle(player.querySelector('.hm__bar')!).backgroundColor === 'rgba(0, 0, 0, 0)' &&
        parseFloat(getComputedStyle(player.querySelector('.hm__bar')!).borderBottomWidth) === 0 &&
        player.querySelectorAll('.hm__sets svg, .hm__sets [class*="dot"]').length === 0,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    };
  });
  expect(bar.height).toBe(32);
  expect(bar.heights).toEqual([32]);
  expect(bar.under).toBe(16);
  expect(bar.rows).toBe(1);
  expect(bar.inside).toBe(true);
  expect(bar.apart).toBe(true);
  expect(bar.targets).toBe(true);
  expect(bar.plain).toBe(true);
  // The bar follows the player's own width: the names a size up from 432 px, the pause button from 520 px,
  // the sets' names from 648 px.
  expect(bar.type).toEqual([bar.width >= 432 ? '15px' : '13px']);
  expect(bar.pause).toBe(bar.width >= 520);
  if (bar.pause) expect(bar.pauseSize).toEqual([32, 32]);
  expect(bar.setNames).toBe(bar.width >= 648);
  expect(bar.overflow).toBeLessThanOrEqual(0);
});

test('the hero film holds while it waits off screen, and plays again when it comes back', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('load');
  const player = page.locator('.hero .hm');
  const paused = () => player.locator('video').evaluate((video: HTMLVideoElement) => video.paused);
  await expect(player).toHaveAttribute('data-playing', '');
  expect(await paused()).toBe(false);
  // Off screen the film holds, and the bar knows it: its button would say "Play the film".
  await page.locator('footer.footer').scrollIntoViewIfNeeded();
  await expect.poll(paused).toBe(true);
  await expect(player).not.toHaveAttribute('data-playing');
  await expect(player.locator('button[data-toggle]')).toHaveAttribute('aria-label', 'Play the film');
  // Back on screen it plays by itself again.
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await expect.poll(paused).toBe(false);
  await expect(player).toHaveAttribute('data-playing', '');
  await expect(player.locator('button[data-toggle]')).toHaveAttribute('aria-label', 'Pause the film');
});

test('on a narrow phone the hero button stays inside the side gutters, and the chapter bar inside the screen, on one row', async ({ page }) => {
  for (const width of [320, 360, 390]) {
    await page.setViewportSize({ width, height: 740 });
    await page.goto('/');
    const row = await page.evaluate(() => {
      const actions = [...document.querySelectorAll('.hero__actions a')].map((a) => a.getBoundingClientRect());
      const book = actions[0]!;
      const gutter = parseFloat(getComputedStyle(document.querySelector('.hero .container')!).paddingLeft);
      const film = document.querySelector('.hero .hm video')!.getBoundingClientRect();
      const chips = [...document.querySelectorAll('.hero .hm__chip')].map((chip) => chip.getBoundingClientRect());
      return {
        actions: actions.length,
        left: book.left,
        right: window.innerWidth - book.right,
        gutter,
        // The film runs to 8 px from the screen's edges; its bar never runs past the film.
        filmLeft: Math.round(film.left),
        filmRight: Math.round(window.innerWidth - film.right),
        chips: chips.length,
        barLeft: chips[0]!.left - film.left,
        barRight: film.right - chips.at(-1)!.right,
        sameRow: new Set(chips.map((chip) => Math.round(chip.top))).size === 1,
        apart: chips.every((chip, i) => i === 0 || chip.left >= chips[i - 1]!.right),
        overflow: document.documentElement.scrollWidth - window.innerWidth,
      };
    });
    expect(row.actions, `${width}px`).toBe(1);
    expect(row.left, `${width}px`).toBeGreaterThanOrEqual(row.gutter - 0.5);
    expect(row.right, `${width}px`).toBeGreaterThanOrEqual(row.gutter - 0.5);
    // The one button stands in the middle of the row.
    expect(Math.abs(row.left - row.right), `${width}px`).toBeLessThanOrEqual(1);
    expect(row.filmLeft, `${width}px`).toBe(8);
    expect(row.filmRight, `${width}px`).toBe(8);
    expect(row.chips, `${width}px`).toBe(5);
    expect(row.sameRow, `${width}px`).toBe(true);
    expect(row.apart, `${width}px`).toBe(true);
    expect(row.barLeft, `${width}px`).toBeGreaterThanOrEqual(0);
    expect(row.barRight, `${width}px`).toBeGreaterThanOrEqual(0);
    expect(row.overflow, `${width}px`).toBeLessThanOrEqual(0);
  }
});

test('on a narrow phone the header fits: brand, booking button and menu inside equal gutters', async ({ page }) => {
  for (const width of [344, 360, 390]) {
    await page.setViewportSize({ width, height: 740 });
    await page.goto('/');
    const fit = await page.evaluate(() => {
      const brand = document.querySelector('.header a')!.getBoundingClientRect();
      const toggle = document.querySelector('.header__toggle')!.getBoundingClientRect();
      const book = document.querySelector('.header__cta')!.getBoundingClientRect();
      return { left: brand.left, right: window.innerWidth - toggle.right, book: book.width, overflow: document.documentElement.scrollWidth - window.innerWidth };
    });
    expect(fit.overflow, `${width}px`).toBeLessThanOrEqual(0);
    // Under 360px the bar has no room for the button: the menu sheet carries it.
    if (width >= 360) expect(fit.book, `${width}px`).toBeGreaterThan(0);
    expect(Math.abs(fit.left - fit.right), `${width}px`).toBeLessThanOrEqual(1);
  }
});

test('on a phone the headline is two balanced lines, and no word stands alone', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'The phone headline');
  for (const width of [320, 360, page.viewportSize()!.width]) {
    await page.setViewportSize({ width, height: 740 });
    await page.goto('/');
    const lines = await page.locator('.hero__title').evaluate((title) => {
      // Every word of the headline with the line it stands on.
      const words: { word: string; top: number; left: number; right: number }[] = [];
      const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        for (const match of node.textContent!.matchAll(/\S+/g)) {
          const range = document.createRange();
          range.setStart(node, match.index);
          range.setEnd(node, match.index + match[0].length);
          const box = range.getBoundingClientRect();
          words.push({ word: match[0], top: Math.round(box.top), left: box.left, right: box.right });
        }
      }
      const tops = [...new Set(words.map((w) => w.top))].sort((a, b) => a - b);
      return tops.map((top) => {
        const row = words.filter((w) => w.top === top);
        return { words: row.map((w) => w.word), width: Math.max(...row.map((w) => w.right)) - Math.min(...row.map((w) => w.left)) };
      });
    });
    expect(lines.map((line) => line.words.join(' ')), `${width}px`).toEqual(['Vision AI for', 'restaurant chains.']);
    for (const line of lines) expect(line.words.length, `${width}px`).toBeGreaterThanOrEqual(2);
    // Balanced: the shorter line is at least two thirds of the longer one.
    const [short, long] = lines.map((line) => line.width).sort((a, b) => a - b);
    expect(short! / long!, `${width}px`).toBeGreaterThanOrEqual(2 / 3);
  }
});
