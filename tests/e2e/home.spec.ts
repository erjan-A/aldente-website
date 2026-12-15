import { CLIPS, clip as address } from '../../src/lib/media';
import { expect, test } from './fixtures';

test('a product clip scrolled past before it had loaded still plays by itself later, in a loop and without controls', async ({ page }) => {
  // A slow clip: the visitor reaches it and scrolls on before it starts.
  await page.route('**/media/tab.mp4*', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1200));
    await route.continue();
  });
  await page.goto('/');
  // The first order sheet's clip.
  const clip = page.locator('#tab loop-video video');
  await expect(clip).toHaveAttribute('src', address('tab'));
  await clip.scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(1800);
  await clip.scrollIntoViewIfNeeded();
  await expect.poll(() => clip.evaluate((video: HTMLVideoElement) => !video.paused && video.currentTime > 0), { timeout: 15_000 }).toBe(true);
  expect(await clip.evaluate((video: HTMLVideoElement) => ({ controls: video.controls, loop: video.loop }))).toEqual({ controls: false, loop: true });
});

test('no page has a "Watch it work" button or ships the watch dialog: the hero film is the demo', async ({ page }) => {
  // Owner, 2026-11-27: the film in the hero is the demo, so the second "watch" action and its dialog are gone.
  for (const path of ['/', '/terms']) {
    await page.goto(path);
    await expect(page.locator('dialog.watch, watch-dialog'), path).toHaveCount(0);
    await expect(page.locator('[data-watch]'), path).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Watch it work' }), path).toHaveCount(0);
  }
});

test.describe('home page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('leads with vision AI for restaurant chains and loads without errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => msg.type() === 'error' && errors.push(msg.text()));
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Vision AI for restaurant chains.');
    // The headline names who the page is for, so no pill stands above it.
    await expect(page.locator('.hero .pill')).toHaveCount(0);
    await expect(page.locator('.hero .eyebrow')).toHaveCount(0);
    // Two plain lines under it: what a chain gets.
    await expect(page.locator('.hero__lead > li')).toHaveText([
      'More orders at peak, fewer wrong orders, proof for every refund claim.',
      'Search any store in plain words, and set tasks that run every shift.',
    ]);
    // On the orange hero the booking button is the dark one: the orange button would vanish into the ground.
    await expect(page.locator('.hero')).toHaveClass(/tone-orange/);
    await expect(page.locator('.hero .btn--dark')).toHaveText(['Book a live demo']);
    await expect(page.locator('.hero__facts')).toHaveCount(0);
    // One compact button and no second action, on phones too.
    await expect(page.locator('.hero__actions a')).toHaveCount(1);
    await expect(page.locator('.hero a')).toHaveCount(1);
    const book = await page.locator('.hero__actions a').boundingBox();
    expect(book!.height).toBeLessThanOrEqual(48);
    expect(book!.height).toBeGreaterThanOrEqual(44);
    expect(errors).toEqual([]);
  });

  test('asks for the hero film\'s poster at once: it is the largest thing on the first screen', async ({ page }) => {
    // Measured 2026-12-01 on a slow phone: the poster painted at 3.0 s without this line and at 1.3 s with it.
    const poster = await page.locator('film-chapters.hm video').getAttribute('poster');
    const preload = page.locator('head link[rel="preload"][as="image"]');
    await expect(preload).toHaveCount(1);
    await expect(preload).toHaveAttribute('href', poster!);
    await expect(preload).toHaveAttribute('fetchpriority', 'high');
    // Only the home page has the film; another page preloads no picture.
    await page.goto('/pricing');
    await expect(page.locator('head link[rel="preload"][as="image"]')).toHaveCount(0);
  });

  test('plays the hero film by itself: one film without controls, and a bar of two sets under it', async ({ page }) => {
    const player = page.locator('film-chapters.hm');
    const film = player.locator('video');
    await expect(player).toHaveAttribute('data-playing', '');
    // One film: the footage alone, with its text alternative.
    await expect(film).toHaveCount(1);
    // The address carries the clip's version, so the host can keep it for a year.
    await expect(film).toHaveAttribute('src', address('film-stage'));
    await expect(film).toHaveAttribute('aria-label', /^Aldente at work, product by product/);
    // The script does the playing, so the film loses its controls.
    await expect(film).not.toHaveAttribute('controls');
    expect(await film.evaluate((video: HTMLVideoElement) => ({ paused: video.paused, muted: video.muted, loop: video.loop }))).toEqual({
      paused: false,
      muted: true,
      loop: true,
    });
    // The bar: two sets, every order and every shift. The developer product is not in the film.
    await expect(player.getByRole('group', { name: 'Every order' }).getByRole('button')).toHaveText(['Tab', 'Verify', 'Dispute']);
    await expect(player.getByRole('group', { name: 'Every shift' }).getByRole('button')).toHaveText(['Search', 'Playbooks']);
    await expect(player).not.toContainText(/MCP|API/);
    // No words under the film: the bar names the chapters.
    await expect(page.locator('.hm figcaption')).toHaveCount(0);
  });

  test('a chapter name jumps the hero film to its chapter and marks it: by click and by keyboard', async ({ page, browserName }) => {
    const player = page.locator('film-chapters.hm');
    const chapter = (name: string) => player.getByRole('button', { name, exact: true });
    const at = () => player.locator('video').evaluate((video: HTMLVideoElement) => video.currentTime);
    await expect(player).toHaveAttribute('data-playing', '');
    // A click on a name jumps the film to that chapter and marks it, and the film keeps playing.
    await chapter('Verify').click();
    await expect.poll(at).toBeGreaterThanOrEqual(9.7);
    expect(await at()).toBeLessThan(16.2);
    await expect(chapter('Verify')).toHaveAttribute('aria-current', 'true');
    await expect(player.locator('button[aria-current]')).toHaveCount(1);
    await expect(player).toHaveAttribute('data-playing', '');
    // The keyboard does the same: the next name takes focus and Enter picks it.
    // (Safari moves to buttons and links with Option+Tab unless the visitor turned full keyboard access on.)
    await chapter('Verify').focus();
    await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab');
    await expect(chapter('Dispute')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect.poll(at).toBeGreaterThanOrEqual(16.2);
    expect(await at()).toBeLessThan(21.9);
    await expect(chapter('Dispute')).toHaveAttribute('aria-current', 'true');
    await expect(player.locator('button[aria-current]')).toHaveCount(1);
  });

  test('the visitor can pause the hero film: from its button on a wide player, from the footage on a phone', async ({ page, isMobile }) => {
    const player = page.locator('film-chapters.hm');
    const film = player.locator('video');
    const toggle = player.locator('button[data-toggle]');
    const paused = () => film.evaluate((video: HTMLVideoElement) => video.paused);
    await expect(player).toHaveAttribute('data-playing', '');
    if (isMobile) {
      // A narrow player has no pause button: a tap on the footage is the pause.
      await expect(toggle).toBeHidden();
      await film.click();
    } else {
      // One button at the end of the row pauses the film; its name says what a press will do.
      await expect(toggle).toHaveAccessibleName('Pause the film');
      await toggle.click();
      await expect(toggle).toHaveAccessibleName('Play the film');
    }
    await expect.poll(paused).toBe(true);
    await expect(player).not.toHaveAttribute('data-playing');
    if (!isMobile) {
      // The same button plays it again.
      await toggle.click();
      await expect.poll(paused).toBe(false);
      await expect(toggle).toHaveAccessibleName('Pause the film');
    }
  });

  test('draws the ember glow behind the hero, under the content and out of the way of clicks', async ({ page }) => {
    await page.waitForLoadState('load');
    // Where the browser can draw WebGL the glow must really draw: a broken shader may not pass as "plain".
    const webgl = await page.evaluate(() => Boolean(document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl')));
    expect(await page.locator('.hero hero-backdrop').evaluate((el) => getComputedStyle(el).pointerEvents)).toBe('none');
    // With WebGL the glow's layer holds a canvas; without it (some test browsers) the layer is removed and the
    // hero stays plain. Either way nothing else is left behind, and the booking button still takes the click.
    await expect
      .poll(() => page.locator('.hero hero-backdrop').evaluate((el) => (el.children.length === 0 ? 'plain' : el.querySelector('.hb__layer.is-on canvas') ? 'glow' : 'starting')))
      .toBe(webgl ? 'glow' : 'plain');
    await page.locator('.hero').getByRole('link', { name: 'Book a live demo' }).click({ trial: true });
  });

  test('rolls the slat wall behind the closing band, under the content and out of the way of clicks', async ({ page }) => {
    const band = page.locator('.cta');
    await band.scrollIntoViewIfNeeded();
    const sea = band.locator('slat-sea');
    const webgl = await page.evaluate(() => Boolean(document.createElement('canvas').getContext('webgl')));
    expect(await sea.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe('none');
    // With WebGL the layer holds the canvas; without it the layer is removed and the band stays plain orange.
    await expect
      .poll(() => sea.evaluate((el) => (el.children.length === 0 ? 'plain' : el.querySelector('.slats__layer.is-on canvas') ? 'wall' : 'starting')))
      .toBe(webgl ? 'wall' : 'plain');
    // The wall never widens the page, and the booking button still takes the click.
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    await band.getByRole('link', { name: 'Book a live demo' }).click({ trial: true });
  });

  test('shows the whole frame of the hero film, on phones too: nothing is cut off', async ({ page }) => {
    const video = page.locator('.hero .hm__clip video');
    const box = (await video.boundingBox())!;
    // The film is 1280 × 658; the box keeps that shape, so no side of a product screen is cropped.
    expect(Math.abs(box.width / box.height - 1280 / 658)).toBeLessThan(0.02);
    expect(await video.evaluate((v) => getComputedStyle(v).objectFit)).toBe('contain');
    // Nothing is drawn over the footage: no card and no caption stands on it.
    await expect(page.locator('.hero .hm__clip > :not(video)')).toHaveCount(0);
  });

  test('the clip worker answers a byte-range request with that part of the file', async ({ page, request }) => {
    // Safari plays a video only from byte ranges. On a host that sends the whole file instead, the page turns
    // this worker on (clip-rescue.ts) and it cuts the ranges out of the whole file.
    const whole = await (await request.get('/media/dispute.mp4')).body();
    const result = await page.evaluate(async () => {
      await navigator.serviceWorker.register('/clip-sw.js');
      if (!navigator.serviceWorker.controller) await new Promise((resolve) => navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }));
      const part = async (range: string) => {
        const response = await fetch('/media/dispute.mp4', { headers: { Range: range } });
        return { status: response.status, range: response.headers.get('content-range'), type: response.headers.get('content-type'), bytes: [...new Uint8Array(await response.arrayBuffer())] };
      };
      return { head: await part('bytes=0-1'), middle: await part('bytes=1000-1015'), tail: await part('bytes=-8'), open: await part('bytes=231000-'), past: await part('bytes=99999999-') };
    });
    const size = whole.length;
    expect(result.head).toEqual({ status: 206, range: `bytes 0-1/${size}`, type: 'video/mp4', bytes: [...whole.subarray(0, 2)] });
    expect(result.middle).toEqual({ status: 206, range: `bytes 1000-1015/${size}`, type: 'video/mp4', bytes: [...whole.subarray(1000, 1016)] });
    expect(result.tail).toEqual({ status: 206, range: `bytes ${size - 8}-${size - 1}/${size}`, type: 'video/mp4', bytes: [...whole.subarray(size - 8)] });
    expect(result.open.status).toBe(206);
    expect(result.open.range).toBe(`bytes 231000-${size - 1}/${size}`);
    expect(result.open.bytes).toEqual([...whole.subarray(231000)]);
    expect(result.past.status).toBe(416);
    expect(result.past.range).toBe(`bytes */${size}`);
  });

  test('serves the clips small enough to start at once', async ({ request }) => {
    // The clips the pages play (the hero film, one per order sheet, Aldo, Aldente MCP/API in two cuts, and the
    // entry popup's game intro while it runs): the build ships no other (src/lib/media.test.ts).
    expect([...CLIPS].sort()).toEqual(['aldo-chat', 'dinesday-intro', 'dispute', 'film-stage', 'mcp-api', 'mcp-api-tall', 'tab', 'verify']);
    for (const name of CLIPS) {
      const response = await request.head(address(name));
      expect(response.status(), name).toBe(200);
      expect(Number(response.headers()['content-length']), name).toBeLessThan(3_000_000);
    }
  });

  test('states the orders-served figure until live stats exist', async ({ page }) => {
    await expect(page.locator('.proof__line')).toHaveText('2M+ orders served across 200+ restaurant locations.');
    // The line stands still above the moving logos, on a phone too.
    const line = page.locator('.proof__line');
    await expect(line).toBeVisible();
    const before = await line.boundingBox();
    await page.waitForTimeout(600);
    const after = await line.boundingBox();
    expect(after?.x).toBe(before?.x);
    expect(before!.width).toBeGreaterThan(120);
    // It never shares the moving row: above it on a phone, beside it on a wide screen.
    const row = await page.locator('.marquee').boundingBox();
    if (page.viewportSize()!.width < 900) expect(before!.y + before!.height).toBeLessThanOrEqual(row!.y);
    else expect(before!.x + before!.width).toBeLessThanOrEqual(row!.x);
    await expect(page.locator('live-counter')).toHaveCount(0);
  });

  test('names each customer logo once, however often the strip repeats it', async ({ page }) => {
    for (const name of ['McDonald’s', 'KFC', 'Burger King']) {
      await expect(page.locator('.logos').getByRole('img', { name, exact: true })).toHaveCount(1);
    }
    await expect(page.getByRole('img', { name: 'Shaurma Food' })).toHaveCount(0);
  });

  test('runs the sections in the agreed order, and no two neighbours share a ground', async ({ page }) => {
    const sections = page.locator('main > section');
    const read = await sections.evaluateAll((els) =>
      els.map((el) => ({
        id: el.id || el.className.split(' ')[0],
        tone: [...el.classList].find((c) => c.startsWith('tone-')),
        ground: getComputedStyle(el).backgroundColor + getComputedStyle(el).backgroundImage,
      })),
    );
    // Three chapters, one per product set: every order (Tab, Verify, Dispute), Aldo, Aldente MCP/API.
    expect(read.map((r) => r.id)).toEqual(['hero', 'logos', 'products', 'aldo', 'mcp-api', 'integrations', 'results', 'faq', 'cta']);
    expect(read.map((r) => r.tone)).toEqual([
      'tone-orange',
      'tone-surface',
      'tone-dark',
      'tone-paper',
      'tone-dark',
      'tone-surface',
      'tone-paper',
      'tone-dark',
      'tone-orange',
    ]);
    for (let i = 1; i < read.length; i++) expect(read[i]!.ground).not.toBe(read[i - 1]!.ground);
    // The long demos live on the product pages now.
    await expect(page.locator('scroll-story, scroll-beats, aldo-demo, playbook-explorer')).toHaveCount(0);
    // The page talks about what the product does, not the hardware, and labels nothing as a sample or a concept.
    await expect(page.locator('main')).not.toContainText(/tablet/i);
    await expect(page.locator('body')).not.toContainText(/concept demo|sample data|for illustration|generated footage/i);
  });

  test('stays shorter than the old home page (14,231px)', async ({ page, isMobile }) => {
    test.skip(isMobile, 'The length target is set for a 1440px desktop.');
    await page.setViewportSize({ width: 1440, height: 900 });
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    expect(height).toBeLessThanOrEqual(12000);
  });

  test('names each section above its title', async ({ page }) => {
    await expect(page.locator('main .head .pill')).toHaveText(['Every order', 'Aldo', 'Aldente MCP/API', 'Integrations', 'Customer results', 'FAQ']);
  });

  test('shows one result per lead product and three quotes', async ({ page }) => {
    const results = page.locator('#results');
    await expect(results.locator('.tile__value b')).toHaveText(['8%+', '~87%', '1–2+ hours']);
    await expect(results.locator('blockquote')).toHaveCount(3);
    // A result and its quote are one card: the quote starts right under its result, in the same column.
    const pairs = await results.locator('.tile').evaluateAll((cards) =>
      cards.map((card) => {
        const result = card.querySelector('.tile__result')!.getBoundingClientRect();
        const quote = card.querySelector('.quote')!.getBoundingClientRect();
        return { sameColumn: Math.abs(result.left - quote.left) < 1 && Math.abs(result.width - quote.width) < 1, joined: Math.abs(quote.top - result.bottom) < 2 };
      }),
    );
    expect(pairs).toHaveLength(3);
    expect(pairs.every((p) => p.sameColumn && p.joined)).toBe(true);
  });

  test('shows the systems a chain already runs as logos on a tilted plane, under a centred title', async ({ page }) => {
    const section = page.locator('#integrations');
    await section.scrollIntoViewIfNeeded();
    const tiles = section.locator('.shelf__plane > li');
    await expect(tiles).toHaveCount(18);
    // Every logo is a file that loads and draws.
    const drawn = await section.locator('.shelf img').evaluateAll((imgs) =>
      Promise.all((imgs as HTMLImageElement[]).map((img) => img.decode().then(() => img.naturalWidth > 0 && img.getBoundingClientRect().width > 8, () => false))),
    );
    expect(drawn).toHaveLength(18);
    expect(drawn.every(Boolean)).toBe(true);
    for (const name of ['Toast', 'Square', 'DoorDash', 'Uber Eats', 'Grubhub', 'Slack', '7shifts', 'Restaurant365']) {
      await expect(section.getByRole('img', { name, exact: true })).toHaveCount(1);
    }
    const look = await section.evaluate((el) => {
      const rect = (node: Element) => node.getBoundingClientRect();
      const plane = el.querySelector('.shelf__plane')!;
      const items = [...plane.children];
      const first = rect(items[0]!);
      const last = rect(items.at(-1)!);
      const title = rect(el.querySelector('h2')!);
      const shelf = getComputedStyle(el.querySelector('.shelf')!);
      const mask = shelf.getPropertyValue('mask-image') || shelf.getPropertyValue('-webkit-mask-image');
      return {
        // The plane lies back: a 3D matrix, and the nearest tile is drawn larger than the farthest.
        tilted: getComputedStyle(plane).transform.startsWith('matrix3d'),
        nearWider: last.width > first.width * 1.08,
        // No logo spills out of its tile.
        inside: items.every((item) => {
          const t = rect(item);
          const logo = rect(item.querySelector('img')!);
          return logo.left >= t.left && logo.right <= t.right && logo.top >= t.top - 1 && logo.bottom <= t.bottom + 1;
        }),
        // The field fades out toward the visitor.
        fades: mask.includes('gradient'),
        titleCentre: Math.abs(title.left + title.width / 2 - window.innerWidth / 2),
        pillCentre: Math.abs(rect(el.querySelector('.pill')!).left + rect(el.querySelector('.pill')!).width / 2 - window.innerWidth / 2),
        // Nothing but tiles in the field: no mark of ours, no lines.
        onlyTiles: plane.querySelectorAll(':scope > :not(li)').length === 0 && el.querySelectorAll('svg, .hub, [class*="wire"]').length === 0,
      };
    });
    expect(look.tilted).toBe(true);
    expect(look.nearWider).toBe(true);
    expect(look.inside).toBe(true);
    expect(look.fades).toBe(true);
    expect(look.titleCentre).toBeLessThanOrEqual(2);
    expect(look.pillCentre).toBeLessThanOrEqual(2);
    expect(look.onlyTiles).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });

  test('the logo tiles rise and settle in a slow wave, and hold still off screen', async ({ page }) => {
    const section = page.locator('#integrations');
    await section.scrollIntoViewIfNeeded();
    const running = () => section.evaluate((el) => el.getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length);
    await expect.poll(running).toBe(18);
    // Off screen the wave holds, like every other loop on the site.
    await page.locator('.hero').scrollIntoViewIfNeeded();
    await expect(section).toHaveAttribute('data-paused', '');
    expect(await running()).toBe(0);
  });

  test('with reduced motion the logo tiles lie still', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const section = page.locator('#integrations');
    await section.scrollIntoViewIfNeeded();
    expect(await section.evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0);
    await expect(section.locator('.shelf__plane > li')).toHaveCount(18);
  });

  test('answers the usual questions before the closing band', async ({ page }) => {
    const faq = page.locator('.faq');
    await expect(faq.locator('summary')).toHaveCount(6);
    await expect(faq.getByText('How is it priced?')).toHaveCount(0);
    await faq.getByText('Does it work with our POS and delivery apps?').click();
    await expect(faq.getByText('Aldente works with any POS system.')).toBeVisible();
  });
});

test.describe('product chapters', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('every order: one sheet per product, each with its clip, three features, its figure and one link to its page', async ({ page }) => {
    const sheets = page.locator('#products article.sheet');
    expect(await sheets.evaluateAll((els) => els.map((el) => el.id))).toEqual(['tab', 'verify', 'dispute']);
    await expect(sheets.locator('h3')).toHaveText(['Orders rung up while staff build them.', 'Every order checked before pickup.', 'Every refund claim answered with proof.']);
    await expect(sheets.locator('.pill')).toHaveText(['Aldente Tab', 'Aldente Verify', 'Aldente Dispute']);
    expect(await sheets.locator('video').evaluateAll((videos) => videos.map((video) => video.getAttribute('src')))).toEqual([
      address('tab'),
      address('verify'),
      address('dispute'),
    ]);
    for (const id of ['tab', 'verify', 'dispute']) await expect(page.locator(`#${id} .features > li`), id).toHaveCount(3);
    // The measured numbers, the same as in the customer results lower on the page.
    await expect(sheets.locator('.sheet__foot b')).toHaveText(['8%+', '~87%', '1–2+ hours']);
    // One link a sheet, to the product's own page; no booking button in the chapter.
    const links = await sheets.locator('a').evaluateAll((as) => as.map((a) => [a.textContent!.trim(), a.getAttribute('href')]));
    expect(links).toEqual([
      ['See Aldente Tab', '/tab'],
      ['See Aldente Verify', '/order-verification'],
      ['See Aldente Dispute', '/order-verification#dispute'],
    ]);
  });

  test('on a wide screen an order sheet lists its features under its promise, beside a clip as tall as the sheet; with less room they stand in a row under the clip', async ({ page, isMobile }) => {
    test.skip(isMobile, 'A phone sets the sheet in one column');
    // Owner, 2026-12-01: on the desktop the three features stand lined up under the title.
    const measure = () =>
      page.locator('#products article.sheet').evaluateAll((sheets) =>
        sheets.map((sheet) => {
          const box = (el: Element) => {
            const { left, top, right, bottom } = el.getBoundingClientRect();
            return { left, top, right, bottom };
          };
          const part = (selector: string) => box(sheet.querySelector(selector)!);
          return {
            id: sheet.id,
            sheet: box(sheet),
            head: part('.sheet__head'),
            promise: part('h3'),
            clip: part('video'),
            figure: part('.sheet__foot'),
            link: part('.sheet__link'),
            features: [...sheet.querySelectorAll('.features > li')].map(box),
          };
        }),
      );

    for (const width of [1360, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      for (const { id, sheet, head, promise, clip, figure, link, features } of await measure()) {
        const at = `${id} at ${width}px`;
        expect(features, at).toHaveLength(3);
        // One under another, in the words' column: the first under the promise, the last above the figure.
        for (const [i, feature] of features.entries()) {
          expect(Math.abs(feature.left - promise.left), at).toBeLessThanOrEqual(1);
          expect(feature.right, at).toBeLessThan(clip.left);
          expect(feature.top, at).toBeGreaterThanOrEqual(i ? features[i - 1]!.bottom : promise.bottom);
        }
        // The same space as between the sheet's other parts, or more: the free space stands above the figure.
        expect(figure.top - features[2]!.bottom, at).toBeGreaterThanOrEqual(24);
        // The link closes the words' column, close under the figure.
        expect(link.top, at).toBeGreaterThanOrEqual(figure.bottom);
        expect(Math.abs(link.left - promise.left), at).toBeLessThanOrEqual(1);
        // The clip stands alone, from the sheet's top to its foot: level with the head at the top, and the
        // link's words (12 px inside the link) on its last line.
        expect(Math.abs(clip.top - head.top), at).toBeLessThanOrEqual(1);
        expect(Math.abs(link.bottom - 12 - clip.bottom), at).toBeLessThanOrEqual(1);
        expect(Math.abs(sheet.bottom - clip.bottom - (clip.top - sheet.top)), at).toBeLessThanOrEqual(1);
      }
    }

    for (const width of [1100, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      for (const { id, clip, figure, features } of await measure()) {
        const at = `${id} at ${width}px`;
        // A row under the clip, as wide as the clip; the figure's foot is the clip's foot.
        for (const feature of features) {
          expect(feature.top, at).toBeGreaterThanOrEqual(clip.bottom);
          expect(Math.abs(feature.top - features[0]!.top), at).toBeLessThanOrEqual(1);
          expect(feature.left, at).toBeGreaterThanOrEqual(clip.left - 1);
        }
        expect(Math.abs(figure.bottom - clip.bottom), at).toBeLessThanOrEqual(1);
      }
    }
  });

  test('Aldo and Aldente MCP/API are chapters of their own: one sheet each, with its clip and one action', async ({ page }) => {
    const aldo = page.locator('#aldo');
    await expect(aldo.locator('.sheet')).toHaveCount(1);
    await expect(aldo.getByRole('heading', { level: 2 })).toHaveText('Aldo, your chief of staff. Always on, never blinking.');
    await expect(aldo.locator('.features b')).toHaveText(['Search', 'Playbooks']);
    await expect(aldo.locator('video')).toHaveAttribute('src', address('aldo-chat'));
    expect(await aldo.locator('a').evaluateAll((as) => as.map((a) => [a.textContent!.trim(), a.getAttribute('href')]))).toEqual([['See Aldo', '/playbooks']]);

    const api = page.locator('#mcp-api');
    await expect(api.locator('.sheet')).toHaveCount(1);
    await expect(api.getByRole('heading', { level: 2 })).toHaveText('Give your software and AI agents eyes in every store. By webhook, API call or MCP.');
    // Two cuts of one clip, and the screen shows one of them: the wide cut, or the stacked cut on a phone.
    const cuts = api.locator('video');
    expect(await cuts.evaluateAll((videos) => videos.map((video) => video.getAttribute('src')))).toEqual([address('mcp-api'), address('mcp-api-tall')]);
    const shown = await cuts.evaluateAll((videos) => videos.filter((video) => video.getBoundingClientRect().width > 0).map((video) => video.getAttribute('src')));
    expect(shown).toEqual([page.viewportSize()!.width < 640 ? address('mcp-api-tall') : address('mcp-api')]);
    // The developer product's action asks for access; it is counted as a partner request.
    expect(await api.locator('a').evaluateAll((as) => as.map((a) => [a.textContent!.trim(), a.getAttribute('href')]))).toEqual([
      ['Get MCP/API access', '/demo?utm_medium=partner'],
    ]);
  });

  test('has no contents list beside the products: the page scrolls through the sheets', async ({ page }) => {
    // The product tour's sticky contents list (Tab, Verify, Dispute, Playbooks) left with the tour.
    await expect(page.locator('toc-spy, .tour, .tour__toc')).toHaveCount(0);
    await expect(page.locator('main').getByRole('navigation', { name: 'Products' })).toHaveCount(0);
    await expect(page.locator('article.block')).toHaveCount(0);
  });

  for (const id of ['tab', 'verify', 'dispute', 'aldo', 'mcp-api']) {
    test(`#${id}: its clip plays by itself while its sheet is on screen, without controls, and holds when it leaves`, async ({ page }) => {
      // The one cut of the clip that this screen shows.
      const clip = page.locator(`#${id} loop-video video`).filter({ visible: true });
      await expect(clip).toHaveCount(1);
      await clip.evaluate((video) => {
        const box = video.getBoundingClientRect();
        window.scrollTo({ top: box.top + window.scrollY - (window.innerHeight - box.height) / 2, behavior: 'instant' });
      });
      await expect.poll(() => clip.evaluate((video: HTMLVideoElement) => !video.paused && video.currentTime > 0), { timeout: 15_000 }).toBe(true);
      expect(await clip.evaluate((video: HTMLVideoElement) => ({ controls: video.controls, loop: video.loop, muted: video.muted }))).toEqual({
        controls: false,
        loop: true,
        muted: true,
      });
      // Off screen nothing plays: back at the top of the page, the clip has stopped.
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await expect.poll(() => clip.evaluate((video: HTMLVideoElement) => video.paused), { timeout: 15_000 }).toBe(true);
    });
  }

  test('the header’s Aldente MCP/API link jumps to its chapter and sets the address', async ({ page, isMobile }) => {
    if (isMobile) {
      await page.getByRole('button', { name: 'Menu' }).click();
      await page.getByRole('navigation', { name: 'Mobile' }).getByRole('link', { name: /^Aldente MCP\/API/ }).click();
    } else {
      const nav = page.getByRole('navigation', { name: 'Main' });
      await nav.getByRole('button', { name: 'Products' }).click();
      await nav.getByRole('link', { name: /^Aldente MCP\/API/ }).click();
    }
    await expect(page).toHaveURL(/\/#mcp-api$/);
    const title = page.locator('#mcp-api-title');
    await expect(title).toBeInViewport();
    // The chapter stops under the sticky header, not behind it.
    await expect
      .poll(async () => {
        const [section, header] = await Promise.all([page.locator('#mcp-api').boundingBox(), page.locator('.header').boundingBox()]);
        return Math.round(section!.y - (header!.y + header!.height));
      })
      .toBeGreaterThanOrEqual(0);
    // A link to a part of the home page marks nothing as the current page.
    await expect(page.locator('.header [aria-current]')).toHaveCount(0);
  });

  test('works with the keyboard: each sheet’s clip and its link take focus in the page’s order and show it', async ({ page, isMobile, browserName }) => {
    test.skip(isMobile, 'Tab order is checked once, on desktop.');
    // Where the focus stands: the chapter, the element, and whether it shows a focus ring.
    const where = () =>
      page.evaluate(() => {
        const el = document.activeElement!;
        const chapter = el.closest('#tab, #verify, #dispute, #aldo, #mcp-api');
        return `${chapter?.id} ${el.tagName.toLowerCase()} ${getComputedStyle(el).outlineStyle === 'none' ? 'no ring' : 'ring'}`;
      });
    // Safari moves to links with Option+Tab unless the visitor turned full keyboard access on.
    const next = browserName === 'webkit' ? 'Alt+Tab' : 'Tab';
    await page.locator('#tab video').focus();
    const stops: string[] = [];
    for (let i = 0; i < 10; i++) {
      stops.push(await where());
      await page.keyboard.press(next);
    }
    expect(stops).toEqual(['tab', 'verify', 'dispute', 'aldo', 'mcp-api'].flatMap((id) => [`${id} video ring`, `${id} a ring`]));
  });
});

test.describe('Tab page', () => {
  test('explains Tab with the camera view, three steps, the result and its questions', async ({ page }) => {
    await page.goto('/tab');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Orders rung up while staff build them.');
    await expect(page.locator('.page-hero .pill')).toHaveText('Aldente Tab');
    await expect(page.locator('.steps h3')).toHaveText(['The camera sees each scoop', 'The register adds the item', 'The guest pays']);
    // The result is a figure with its line, not a number set as a heading.
    await expect(page.locator('.result__figure')).toHaveText('8%+');
    await expect(page.getByRole('heading', { name: 'More orders in the peak hour' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Ingredient box tracking' })).toBeVisible();
    await expect(page.locator('body')).not.toContainText(/concept demo|sample data|for illustration|generated footage/i);
    await expect(page.locator('.faq summary')).toHaveText([
      'Do staff do anything for each item?',
      'Which POS does it work with?',
      'What hardware does it need?',
      'What else does it track?',
    ]);
  });
});

test.describe('Playbooks page: Slack demo and Playbooks', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/playbooks');
  });

  test('walks through Aldo in Slack with the tabs', async ({ page }) => {
    const demo = page.locator('aldo-demo');
    await demo.getByRole('tab', { name: /Assign/ }).click();
    await expect(demo.locator('[data-slack-channel]')).toHaveText('hr-ops');
    await expect(demo.getByRole('tabpanel')).toContainText('Missing clock-out review');
    await expect(demo.getByRole('tabpanel')).toContainText('Send to');
    await expect(demo.getByRole('tabpanel')).not.toContainText('Owner');
    await expect(demo.getByText('Cancel', { exact: true })).toBeVisible();

    await demo.getByRole('tab', { name: /Assign/ }).press('ArrowDown');
    await expect(demo.getByRole('tab', { name: /Alert/ })).toHaveAttribute('aria-selected', 'true');
    await expect(demo.getByRole('tab', { name: /Alert/ })).toBeFocused();
    await expect(demo.locator('[data-slack-channel]')).toHaveText('district-west');
    await expect(demo.getByRole('tabpanel')).toContainText('closest district manager');
  });

  test('steps through Aldo’s tabs on its own while on screen', async ({ page }) => {
    const demo = page.locator('aldo-demo');
    await demo.scrollIntoViewIfNeeded();
    await expect(demo.getByRole('tab', { name: /Assign/ })).toHaveAttribute('aria-selected', 'true', { timeout: 8000 });
  });

  test('confirms a Playbook in Slack: the card locks and Aldo posts "Playbook created"', async ({ page }) => {
    const demo = page.locator('aldo-demo');
    await demo.getByRole('tab', { name: /Assign/ }).click();
    await demo.getByRole('button', { name: 'Confirm' }).click();
    await expect(demo.getByRole('button', { name: 'Confirm' })).toBeHidden();
    await expect(demo.getByRole('tabpanel')).toContainText(
      'Playbook created: Missing clock-out review. Results will be sent to #hr-review.',
    );
    await demo.getByRole('tab', { name: /Result/ }).click();
    await expect(demo.locator('[data-slack-channel]')).toHaveText('hr-review');
    await demo.getByText('Review case').click();
    await expect(demo.getByText('A camera event does not prove identity or paid hours.')).toBeVisible();
  });

  test('jumps from a Slack answer to the step it sets up', async ({ page }) => {
    const demo = page.locator('aldo-demo');
    await demo.getByRole('button', { name: 'Send this every Monday' }).click();
    const assign = demo.getByRole('tab', { name: /Assign/ });
    await expect(assign).toHaveAttribute('aria-selected', 'true');
    await expect(assign).toBeFocused();
  });

  test('filters Playbooks and draws the chosen one', async ({ page }) => {
    const explorer = page.locator('playbook-explorer');
    await explorer.getByRole('button', { name: 'HR', exact: true }).click();
    await expect(explorer.locator('[data-team]:visible')).toHaveCount(1);

    await explorer.getByRole('button', { name: 'All', exact: true }).click();
    await explorer.getByRole('button', { name: /Long queues/ }).click();
    await expect(explorer.locator('[data-graph-title]')).toHaveText('Long queues');
    await expect(explorer.locator('[data-graph-step="send"]')).toHaveText('Nearest district manager');
  });
});

test.describe('mobile menu', () => {
  test('opens and closes', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'The menu button only shows on small screens.');
    await page.goto('/');
    const toggle = page.getByRole('button', { name: 'Menu' });
    await toggle.click();
    const menu = page.getByRole('navigation', { name: 'Mobile' });
    await expect(menu.getByRole('link', { name: 'Pricing' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(toggle).toBeFocused();
  });

  test('fills the screen, locks the page behind it and closes from its button', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'The menu button only shows on small screens.');
    await page.goto('/tab');
    const toggle = page.getByRole('button', { name: 'Menu' });
    await toggle.click();
    const menu = page.getByRole('navigation', { name: 'Mobile' });
    await expect(menu.getByRole('link', { name: /^Aldente Tab/ })).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('html')).toHaveCSS('overflow', 'hidden');
    // The sheet runs to the bottom of the screen: no half-visible page strip under it.
    // (Polled: the sheet slides in for a quarter of a second.)
    await expect
      .poll(async () => {
        const sheet = (await page.locator('[data-menu-panel]').boundingBox())!;
        return Math.round(sheet.y + sheet.height);
      })
      .toBeGreaterThanOrEqual(page.viewportSize()!.height - 1);
    await toggle.click();
    await expect(menu).toBeHidden();
    await expect(page.locator('html')).not.toHaveAttribute('data-menu-open');
  });

  test('keeps the reader’s place when it opens and closes', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'The menu button only shows on small screens.');
    await page.goto('/');
    await page.evaluate(() => window.scrollTo(0, 1000));
    await expect.poll(() => page.evaluate(() => Math.round(window.scrollY))).toBe(1000);
    const toggle = page.getByRole('button', { name: 'Menu' });
    await toggle.click();
    await expect(page.getByRole('navigation', { name: 'Mobile' })).toBeVisible();
    expect(await page.evaluate(() => Math.round(window.scrollY))).toBe(1000);
    await toggle.click();
    await expect(page.getByRole('navigation', { name: 'Mobile' })).toBeHidden();
    expect(await page.evaluate(() => Math.round(window.scrollY))).toBe(1000);
  });
});

test.describe('header menus', () => {
  test('open from the bar, mark the current page and close on Escape', async ({ page, isMobile }) => {
    test.skip(isMobile, 'The dropdowns only show on wide screens.');
    await page.goto('/order-verification');
    const nav = page.getByRole('navigation', { name: 'Main' });
    const product = nav.getByRole('button', { name: 'Products' });
    await product.click();
    await expect(product).toHaveAttribute('aria-expanded', 'true');
    const verify = nav.getByRole('link', { name: /^Aldente Verify/ });
    await expect(verify).toBeVisible();
    await expect(verify).toHaveAttribute('aria-current', 'page');
    await expect(nav.getByRole('link', { name: /^Aldente Tab/ })).toHaveAttribute('href', '/tab');
    await page.keyboard.press('Escape');
    await expect(verify).toBeHidden();
    await expect(product).toBeFocused();
  });

  test('open without moving the page', async ({ page, isMobile }) => {
    test.skip(isMobile, 'The dropdowns only show on wide screens.');
    await page.goto('/');
    await page.evaluate(() => window.scrollTo(0, 1500));
    await expect.poll(() => page.evaluate(() => Math.round(window.scrollY))).toBe(1500);
    const product = page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Products' });
    await product.click();
    await expect(product).toHaveAttribute('aria-expanded', 'true');
    expect(await page.evaluate(() => Math.round(window.scrollY))).toBe(1500);
  });
});

test.describe('product and solution heroes', () => {
  for (const [path, seeAldo] of [
    ['/playbooks', '#aldo'],
    ['/solutions/operations', '/playbooks#aldo'],
  ] as const) {
    test(`${path}: a visual beside the copy, one orange "Book a live demo", "See Aldo in action" to the demo`, async ({ page }) => {
      await page.goto(path);
      const hero = page.locator('.page-hero');
      await expect(hero.locator('.page-hero__media')).toBeVisible();
      await expect(hero.locator('.btn--primary')).toHaveText(['Book a live demo']);
      await expect(hero.getByRole('link', { name: 'See Aldo in action' })).toHaveAttribute('href', seeAldo);
      await expect(page.getByRole('link', { name: 'Get Aldo in Slack' })).toHaveCount(0);
    });
  }

  test('/aldo and /analytics, the retired pages, lead to /playbooks', async ({ page }) => {
    for (const old of ['/aldo', '/analytics']) {
      await page.goto(old);
      await expect(page).toHaveURL(/\/playbooks$/);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ask once in Slack, and it runs every shift.');
    }
  });

  test('no page greets the visitor with a popup: the game is at /play, and nothing announces it', async ({ page }) => {
    for (const path of ['/', '/pricing', '/tab']) {
      await page.goto(path);
      await expect(page.locator('promo-popup, dialog.promo'), path).toHaveCount(0);
    }
  });

  test('/playbooks: Slack first, then a Playbook with its camera frame, then what the cameras read', async ({ page }) => {
    await page.goto('/playbooks');
    // v2: the product is Aldo, with two functions, Search and Playbooks.
    await expect(page.locator('.page-hero .pill')).toHaveText('Aldo');
    // One sentence per heading, like the other product pages: not two clipped ones.
    await expect(page.locator('#playbooks-title')).toHaveText('Say it once, and it becomes a Playbook.');
    const order = await page.locator('main > section, main > aldo-demo, main section').evaluateAll((els) => els.map((el) => el.id).filter(Boolean));
    expect(order.indexOf('aldo')).toBeLessThan(order.indexOf('playbooks'));
    expect(order.indexOf('playbooks')).toBeLessThan(order.indexOf('analytics'));
    // Choosing a Playbook swaps the frame its message carries.
    const explorer = page.locator('playbook-explorer');
    await expect(explorer.locator('[data-shot]:visible')).toHaveAttribute('data-shot', 'exit');
    await explorer.getByRole('button', { name: /Long queues/ }).click();
    await expect(explorer.locator('[data-shot]:visible')).toHaveAttribute('data-shot', 'counter');
    await expect(explorer.locator('[data-shot]:visible img')).toBeVisible();
    await expect(page.locator('.cams > li')).toHaveCount(4);
    await expect(page.locator('body')).not.toContainText(/Aldente Vision|Chief of Staff|tablet/i);
  });

  test('/playbooks books the Aldo demo', async ({ page }) => {
    await page.goto('/playbooks');
    await expect(page.locator('.page-hero .btn--primary')).toHaveAttribute('href', '/demo?plan=starter');
    await expect(page.locator('.cta').getByRole('link', { name: 'Book a live demo' })).toHaveAttribute('href', '/demo?plan=starter');
  });
});
