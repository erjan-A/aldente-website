import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { Window } from 'happy-dom';
import { beforeAll, describe, expect, it } from 'vitest';
import Analytics from '../../src/components/home/Analytics.astro';
import ProductTour from '../../src/components/home/ProductTour.astro';
import SectionHeader from '../../src/components/ui/SectionHeader.astro';
import Playbooks from '../../src/components/home/Playbooks.astro';
import Voices from '../../src/components/home/Voices.astro';
import PlanGrid from '../../src/components/pricing/PlanGrid.astro';
import Header from '../../src/components/site/Header.astro';
import SlackMessage from '../../src/components/slack/SlackMessage.astro';
import SlackWindow from '../../src/components/slack/SlackWindow.astro';
import { PLAYBOOKS } from '../../src/data/playbooks';
import { FOOTER, NAV_GROUPS, SITE, isNavMenu } from '../../src/data/site';
import { clip } from '../../src/lib/media';

let container: AstroContainer;

beforeAll(async () => {
  container = await AstroContainer.create();
});

// Astro renders in Node; happy-dom only parses the output.
const parser = new new Window().DOMParser();
const parse = (html: string) => parser.parseFromString(html, 'text/html') as unknown as Document;

describe('SlackWindow', () => {
  it('renders the active channel and the composer', async () => {
    const html = await container.renderToString(SlackWindow, {
      props: { active: 'hr-ops' },
      slots: { default: '<p>message</p>' },
    });
    const doc = parse(html);
    expect(doc.querySelector('[data-slack-channel]')?.textContent).toBe('hr-ops');
    expect(doc.querySelector('[data-slack-composer]')?.textContent).toBe('Message #hr-ops');
    expect(doc.querySelector('figure')?.getAttribute('aria-label')).toBe('Aldo in Slack');
    expect(html).toContain('<p>message</p>');
  });

  it('stays minimal, as the design system asks: no sidebar, no title bar with search, no member count', async () => {
    const html = await container.renderToString(SlackWindow, { props: { active: 'hr-ops' } });
    const doc = parse(html);
    expect(doc.querySelector('.slack-window__sidebar, .slack-window__top, .slack-window__search, .slack-window__members')).toBeNull();
    expect(doc.body.textContent).not.toContain('Search');
  });
});

describe('SlackMessage', () => {
  it('shows Aldo with its avatar and no app badge', async () => {
    const html = await container.renderToString(SlackMessage, { props: { author: 'Aldo', time: '9:02 AM' } });
    const doc = parse(html);
    expect(doc.querySelector('.slack-message__avatar--aldo')).not.toBeNull();
    expect(doc.body.textContent).not.toContain('APP');
    expect(doc.querySelector('time')?.textContent).toBe('9:02 AM');
  });

  it('uses initials for people', async () => {
    const html = await container.renderToString(SlackMessage, { props: { author: 'HR manager', avatar: 'HR', time: '4:20 PM' } });
    const doc = parse(html);
    expect(doc.querySelector('.slack-message__avatar')?.textContent?.trim()).toBe('HR');
    expect(doc.querySelector('.slack-message__app')).toBeNull();
  });

  it('shows the time it is given, never the visitor’s clock', async () => {
    const html = await container.renderToString(SlackMessage, { props: { author: 'Aldo', time: '12:41', app: true } });
    expect(parse(html).querySelector('time')?.textContent).toBe('12:41');
    expect(html).not.toContain('live-clock');
  });
});

describe('Playbooks', () => {
  it('renders every Playbook with parseable data and a filter per team', async () => {
    const doc = parse(await container.renderToString(Playbooks));
    const cards = [...doc.querySelectorAll<HTMLElement>('[data-playbook]')];
    expect(cards).toHaveLength(PLAYBOOKS.length);
    expect(JSON.parse(cards[0]!.dataset.playbook!)).toEqual(PLAYBOOKS[0]);
    expect([...doc.querySelectorAll('[data-filter]')].map((b) => b.textContent)).toEqual([
      'All',
      'HR',
      'Operations',
      'Orders',
      'Dining room',
      'Catering',
    ]);
  });

  it('starts the graph on the first Playbook', async () => {
    const doc = parse(await container.renderToString(Playbooks));
    expect(doc.querySelector('[data-graph-title]')?.textContent).toBe(PLAYBOOKS[0]!.title);
    expect(doc.querySelector('[data-graph-step="send"]')?.textContent?.trim()).toBe(PLAYBOOKS[0]!.destination);
  });

  it('shows the frame each Playbook sends: a real photo per kind, only the first one visible', async () => {
    const doc = parse(await container.renderToString(Playbooks));
    const shots = [...doc.querySelectorAll<HTMLElement>('.pb__card [data-shot]')];
    expect(shots.map((s) => s.dataset.shot).sort()).toEqual([...new Set(PLAYBOOKS.map((p) => p.shot))].sort());
    expect(shots.filter((s) => !s.hasAttribute('hidden')).map((s) => s.dataset.shot)).toEqual([PLAYBOOKS[0]!.shot]);
    for (const shot of shots) {
      expect(shot.querySelector('img')?.getAttribute('alt'), shot.dataset.shot).toBeTruthy();
      expect(shot.querySelector('.slack-media__label')?.textContent, shot.dataset.shot).toBeTruthy();
    }
    // Only the frames the listed Playbooks use are rendered.
    const hr = parse(await container.renderToString(Playbooks, { props: { team: 'HR' } }));
    expect([...hr.querySelectorAll<HTMLElement>('[data-shot]')].map((s) => s.dataset.shot)).toEqual(['exit']);
  });

  it('limits to one team without filters on solution pages', async () => {
    const doc = parse(await container.renderToString(Playbooks, { props: { team: 'HR' } }));
    expect(doc.querySelectorAll('[data-playbook]')).toHaveLength(PLAYBOOKS.filter((p) => p.team === 'HR').length);
    expect(doc.querySelector('[data-filter]')).toBeNull();
    expect(doc.querySelector('.playbooks__teams')).toBeNull();
  });

  it('on a solution page: leaves out the hero Playbook, asks as that team, and keeps a visible heading', async () => {
    const doc = parse(
      await container.renderToString(Playbooks, {
        props: {
          team: 'Operations',
          exclude: ['unattended-counter'],
          asker: { role: 'Shift lead', initials: 'SL', color: '#805ad5' },
          title: 'More Playbooks',
          muted: 'for operations teams.',
        },
      }),
    );
    const ids = [...doc.querySelectorAll<HTMLElement>('[data-playbook]')].map((b) => JSON.parse(b.dataset.playbook!).id);
    expect(ids).not.toContain('unattended-counter');
    expect(ids.length).toBe(PLAYBOOKS.filter((p) => p.team === 'Operations').length - 1);
    expect(doc.querySelector('.pb__request-meta')?.textContent).toBe('Shift lead to Aldo');
    expect(doc.querySelector('.pb__avatar')?.textContent).toBe('SL');
    const h2 = doc.getElementById('playbooks-title')!;
    expect(h2.classList.contains('visually-hidden')).toBe(false);
    expect(h2.textContent?.replace(/\s+/g, ' ').trim()).toBe('More Playbooks for operations teams.');
    expect(doc.querySelector('.playbooks__cta')).toBeNull();
  });


  it('ends on the explorer, with no "comes with" band under it', async () => {
    const doc = parse(await container.renderToString(Playbooks));
    expect(doc.querySelector('.playbooks__cta')).toBeNull();
    expect(doc.body.textContent).not.toContain('Aldo and its Playbooks come with');
  });
});

describe('Home hero and CTA band', () => {
  it('Hero: the vision AI claim for restaurant chains, and one action: book a live demo', async () => {
    const { default: Hero } = await import('../../src/components/home/Hero.astro');
    const html = await container.renderToString(Hero);
    const doc = parse(html);
    const h1 = doc.querySelector('h1')!;
    // The headline names the audience, so no pill stands above it.
    expect(h1.textContent).toBe('Vision AI for restaurant chains.');
    expect(h1.querySelector('span')?.textContent).toBe('Vision AI');
    expect(h1.previousElementSibling).toBeNull();
    expect(doc.querySelector('.hero__copy .pill')).toBeNull();
    // No number in the headline: the products share it.
    expect(h1.textContent).not.toMatch(/\d/);
    // One compact button and nothing under it: the film beside it is the demo, so nothing says "watch".
    const actions = [...doc.querySelectorAll('.hero__actions a')];
    expect(actions.map((a) => [a.textContent?.trim(), a.getAttribute('href')])).toEqual([['Book a live demo', '/demo']]);
    expect(actions.every((a) => a.classList.contains('btn--sm'))).toBe(true);
    expect(doc.querySelector('[data-watch]')).toBeNull();
    expect(html).not.toContain('Watch it work');
    expect(html).not.toContain('/media/watch.mp4');
    expect(doc.querySelector('.hero__facts')).toBeNull();
    expect(html).not.toContain('500 ms');
    expect(html).not.toContain('Chief of Staff');
  });

  it('HeroMedia: one film with a chapter bar in two sets (every order, every shift) and one pause button', async () => {
    const { default: HeroMedia } = await import('../../src/components/home/HeroMedia.astro');
    const { FILM_CHAPTERS } = await import('../../src/data/film');
    const html = await container.renderToString(HeroMedia);
    const doc = parse(html);
    const player = doc.querySelector('film-chapters')!;
    // One film, not a clip per tab: the old tabs are gone.
    expect(doc.querySelector('media-tabs')).toBeNull();
    expect(doc.querySelectorAll('[role="tab"], [role="tablist"], [role="tabpanel"]')).toHaveLength(0);
    const videos = [...player.querySelectorAll('video')];
    // The clip's address carries its version (src/lib/media.ts), so the host can keep it for a year.
    expect(videos.map((v) => v.getAttribute('src'))).toEqual([clip('film-stage')]);
    // The film works without the script: controls, a poster, a text alternative, silent and inline.
    for (const attr of ['controls', 'muted', 'loop', 'playsinline', 'poster', 'aria-label']) expect(videos[0]!.hasAttribute(attr), attr).toBe(true);
    expect(videos[0]!.getAttribute('preload')).toBe('metadata');
    expect(videos[0]!.getAttribute('aria-label')).toMatch(/^Aldente at work, product by product\./);
    // The bar: two named sets, the order products, then what a chain does on every shift.
    const sets = [...player.querySelectorAll('.hm__bar [role="group"]')];
    expect(sets.map((set) => doc.getElementById(set.getAttribute('aria-labelledby')!)?.textContent?.trim())).toEqual(['Every order', 'Every shift']);
    expect(sets.map((set) => [...set.querySelectorAll('button')].map((chip) => chip.textContent?.trim()))).toEqual([
      ['Tab', 'Verify', 'Dispute'],
      ['Search', 'Playbooks'],
    ]);
    // Each name is a button that carries its chapter's seconds; the chapters follow one another without a gap.
    const chips = [...player.querySelectorAll('.hm__sets button')];
    expect(chips.every((chip) => chip.getAttribute('type') === 'button')).toBe(true);
    expect(chips.map((chip) => [Number(chip.getAttribute('data-from')), Number(chip.getAttribute('data-until'))])).toEqual(
      FILM_CHAPTERS.map((chapter) => [chapter.from, chapter.until]),
    );
    for (const [i, chip] of chips.entries()) {
      if (i > 0) expect(chip.getAttribute('data-from'), chip.textContent ?? '').toBe(chips[i - 1]!.getAttribute('data-until'));
    }
    // One button pauses the film and plays it again; its name says what a press will do.
    const toggles = [...player.querySelectorAll('button[data-toggle]')];
    expect(toggles).toHaveLength(1);
    expect(toggles[0]!.getAttribute('aria-label')).toBe('Play the film');
    expect(toggles[0]!.getAttribute('data-label-pause')).toBe('Pause the film');
    expect(toggles[0]!.querySelectorAll('svg')).toHaveLength(2);
    // The bar is plain words: no icon in a chapter name, no card on the footage, no caption under it.
    expect(player.querySelector('.hm__sets svg')).toBeNull();
    expect(player.querySelector('.card')).toBeNull();
    expect(doc.querySelector('figcaption')).toBeNull();
    // The developer product has its own chapter lower on the page: it is not in the film or its bar.
    expect(html).not.toMatch(/MCP|API/);
    expect(html).not.toMatch(/[Cc]oncept|[Ss]ample|generated footage/);
    // Nor does a caption insist that footage is real: that plants the doubt it answers.
    expect(html).not.toMatch(/\breal\b/i);
    expect(html).not.toMatch(/[Rr]eversed|won back|Won back/);
  });

  it('LogoBand: the orders-served line and the logos as their own surface band', async () => {
    const { default: LogoBand } = await import('../../src/components/home/LogoBand.astro');
    const doc = parse(await container.renderToString(LogoBand));
    const band = doc.querySelector('section')!;
    expect(band.classList.contains('tone-surface')).toBe(true);
    expect(band.getAttribute('aria-label')).toBe('Customers');
    expect(band.querySelector('.proof__line')?.textContent).toContain('orders served across 200+ restaurant locations.');
    // Six customers in a moving row: the three chains mixed with the three newer ones. The second set only
    // exists to close the loop, so it is hidden from assistive technology.
    const sets = [...band.querySelectorAll('.marquee__track > li.marquee__logo')];
    const first = sets.filter((li) => li.getAttribute('aria-hidden') !== 'true');
    expect(first.map((li) => li.querySelector('img')?.getAttribute('alt'))).toEqual(['McDonald’s', 'Melt Shack', 'KFC', 'Birdline Chicken', 'Burger King', 'Limepost Tacos']);
    expect(sets.length).toBe(first.length * 2);
    expect(sets.every((li) => li.querySelector('img')?.getAttribute('loading') === 'eager')).toBe(true);
    // The orders line never moves: only logos ride in the row.
    expect(band.querySelector('.marquee__track > li:not(.marquee__logo)')).toBeNull();
  });

  it('section titles are one plain sentence each, the second half muted', async () => {
    const title = async (path: string) => {
      const { default: Section } = await import(/* @vite-ignore */ path);
      return parse(await container.renderToString(Section)).querySelector('h2')?.textContent?.replace(/\s+/g, ' ').trim();
    };
    expect(await title('../../src/components/home/Problem.astro')).toBe('Delivery apps refund the guest, and the store pays, right or wrong.');
    expect(await title('../../src/components/home/Results.astro')).toBe('Most errors stop at the counter, and the team gets its hours back.');
    expect(await title('../../src/components/home/Integrations.astro')).toBe('Aldente fits the stack you run, so a rollout replaces nothing.');
  });

  it('Results: one quote per product, the first from a serving-line chain about Aldente Tab', async () => {
    const { default: Results } = await import('../../src/components/home/Results.astro');
    const doc = parse(await container.renderToString(Results));
    const cards = [...doc.querySelectorAll('.tile')];
    expect(cards.map((c) => c.querySelector('.pill')?.textContent?.trim())).toEqual(['Aldente Tab', 'Aldente Verify', 'Aldente Dispute']);
    expect(cards[0]!.querySelector('blockquote')?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      '“Our lines are moving faster, and every box on our serving line is tracked.”',
    );
    // Signed by role and chain type, never by name.
    expect(cards[0]!.querySelector('figcaption')?.textContent?.replace(/\s+/g, ' ').trim()).toMatch(/^VP of Operations\s*Fast-casual bowl chain/);
  });

  it('Hero: two plain lines under the headline, what a chain gets, without icons or product names', async () => {
    const { default: Hero } = await import('../../src/components/home/Hero.astro');
    const doc = parse(await container.renderToString(Hero));
    const lines = [...doc.querySelectorAll('.hero__lead > li')];
    expect(lines.map((li) => li.textContent?.trim())).toEqual([
      'More orders at peak, fewer wrong orders, proof for every refund claim.',
      'Search any store in plain words, and set tasks that run every shift.',
    ]);
    expect(doc.querySelector('.hero__lead svg')).toBeNull();
    // The second line names search and tasks, not Aldo; the developer product stays out of the hero.
    const copy = doc.querySelector('.hero__copy')!.textContent ?? '';
    expect(copy).not.toMatch(/\bAldo\b/);
    expect(copy).not.toMatch(/MCP|API/);
    // The film stands in the hero, after the words.
    expect(doc.querySelector('.hero__copy')!.compareDocumentPosition(doc.querySelector('.hero film-chapters')!) & 4).toBe(4);
  });

  it('Cta: one action, "Book a live demo", and nothing under it', async () => {
    const { default: Cta } = await import('../../src/components/home/Cta.astro');
    const links = (doc: Document) =>
      [...doc.querySelectorAll('.cta__actions a')].map((a) => [a.textContent?.trim(), a.getAttribute('href')]);
    const home = parse(await container.renderToString(Cta, { request: new Request('https://aldenteai.com/') }));
    expect(links(home)).toEqual([['Book a live demo', '/demo']]);
    const pricing = parse(await container.renderToString(Cta, { request: new Request('https://aldenteai.com/pricing.html') }));
    expect(links(pricing)).toEqual([['Book a live demo', '/demo']]);
    // The band ends on its button: no pricing link and no line about the next page.
    expect(home.querySelector('.cta__next')).toBeNull();
    expect(home.body.textContent).not.toMatch(/Compare plans|You pick a time/);
    // The slat wall behind the band is decoration: hidden from assistive technology, before the content.
    const sea = home.querySelector('.cta > slat-sea')!;
    expect(sea.getAttribute('aria-hidden')).toBe('true');
    expect(sea.nextElementSibling?.classList.contains('cta__inner')).toBe(true);
    expect(home.querySelector('.cta__mark')).toBeNull();
  });
});

describe('Analytics', () => {
  const heading = { title: 'What the cameras read,', muted: 'by location and hour.', lead: 'Every event adds up.' };

  it('renders its visible heading from title, and labels the section with it', async () => {
    const doc = parse(await container.renderToString(Analytics, { props: heading }));
    const h2 = doc.querySelector('h2')!;
    expect(h2.id).toBe('analytics-title');
    expect(h2.classList.contains('visually-hidden')).toBe(false);
    expect(h2.textContent?.replace(/\s+/g, ' ').trim()).toBe('What the cameras read, by location and hour.');
    expect(doc.querySelectorAll('h2')).toHaveLength(1);
    expect(doc.querySelector('section')?.getAttribute('aria-labelledby')).toBe(h2.id);
    expect(doc.querySelector('section')?.classList.contains('analytics--flush')).toBe(false);
  });

  it('gives every metric an icon and a preview that screen readers skip', async () => {
    const doc = parse(await container.renderToString(Analytics, { props: heading }));
    const metrics = [...doc.querySelectorAll('.metric')];
    expect(metrics.map((m) => m.querySelector('h3')?.textContent)).toEqual([
      'Visitor traffic',
      'Occupancy',
      'Queues',
      'Tables',
      'Staff presence',
      'Repeat visits',
      'Peak hours',
      'Leaderboards',
    ]);
    for (const metric of metrics) {
      expect(metric.querySelector('.metric__head svg')).not.toBeNull();
      expect(metric.querySelector('.viz')?.getAttribute('aria-hidden')).toBe('true');
      expect(metric.querySelector('.viz')?.children.length).toBeGreaterThan(0);
    }
  });
});

describe('Home sections consistency', () => {
  it('OrderStory: keeps a visible h2 from title above the step titles, and labels the section with it', async () => {
    const { default: OrderStory } = await import('../../src/components/home/OrderStory.astro');
    const doc = parse(await container.renderToString(OrderStory, { props: { title: 'How an order', muted: 'is verified.', product: null } }));
    const h2 = doc.querySelector('h2')!;
    expect(h2.textContent?.replace(/\s+/g, ' ').trim()).toBe('How an order is verified.');
    expect(h2.classList.contains('visually-hidden')).toBe(false);
    expect(doc.querySelectorAll('h2')).toHaveLength(1);
    expect(doc.querySelector('section')?.getAttribute('aria-labelledby')).toBe(h2.id);
    expect(doc.querySelector('section')?.hasAttribute('aria-label')).toBe(false);
    expect(doc.querySelector('.pill')).toBeNull();
  });

  it('builds card-like blocks from the shared Card', async () => {
    const analytics = parse(await container.renderToString(Analytics, { props: { title: 'What the cameras read' } }));
    expect(analytics.querySelectorAll('.cams > li.cam')).toHaveLength(4);
  });

  it('ProductTour: Dispute shows evidence, never an outcome, and nothing names a speed', async () => {
    const html = await container.renderToString(ProductTour);
    const doc = parse(html);
    expect([...doc.querySelectorAll('#dispute .st')].map((st) => st.textContent?.trim())).toEqual(['New claim', 'Evidence ready']);
    expect(html).not.toMatch(/Reversed|[Ww]on back|500 ms|half a second/);
  });

  it('Results: one number per lead product with the maths, then three quotes by role, one per product they speak about', async () => {
    const { default: Results } = await import('../../src/components/home/Results.astro');
    const doc = parse(await container.renderToString(Results));
    const text = (el: Element | null | undefined) => el?.textContent?.replace(/\s+/g, ' ').trim();
    const tiles = [...doc.querySelectorAll('.tile')];
    expect(tiles.map((t) => text(t.querySelector('.pill')))).toEqual(['Aldente Tab', 'Aldente Verify', 'Aldente Dispute']);
    expect(tiles.map((t) => text(t.querySelector('.tile__value')))).toEqual([
      '8%+ more orders at peak',
      '~87% fewer wrong orders',
      '1–2+ hours a day saved',
    ]);
    // Each result is one short line of the same kind, and none names where it was measured.
    const lines = tiles.map((t) => text(t.querySelector('.tile__text'))!);
    expect(lines).toEqual([
      'In the peak hour, at a 225-store serving-line chain.',
      'Wrong orders went from 14–16 a day to about 2.',
      'No more searching footage for each refund claim.',
    ]);
    expect(doc.body.textContent).not.toMatch(/one location of a regional/i);
    // The quotes are short and close in length, so the three cards end level.
    const said = tiles.map((t) => text(t.querySelector('blockquote'))!.length);
    expect(Math.max(...said)).toBeLessThanOrEqual(100);
    expect(Math.max(...said) - Math.min(...said)).toBeLessThanOrEqual(24);
    // No money footnote under the first result: the three results read the same.
    expect(doc.querySelector('.results__note')).toBeNull();
    expect(doc.body.textContent).not.toMatch(/\$74K/);
    expect(tiles.every((t) => t.classList.contains('card'))).toBe(true);
    // Each product is one card: its measured result on top, its operator's words below. One pill names both.
    const quotes = tiles.map((t) => t.querySelector('.quote')!);
    expect(quotes.every(Boolean)).toBe(true);
    expect(doc.querySelectorAll('.quote')).toHaveLength(3);
    expect(tiles.every((t) => t.querySelectorAll('.pill').length === 1)).toBe(true);
    expect(tiles.every((t) => t.querySelector('.tile__result')!.compareDocumentPosition(t.querySelector('.quote')!) & 4)).toBe(true);
    expect(doc.querySelector('.results__quotes')).toBeNull();
    expect(doc.body.textContent).not.toMatch(/tablet/i);
    expect(quotes.map((q) => text(q.querySelector('figcaption b')))).toEqual(['VP of Operations', 'Director of Operations', 'Head of Off-Premise']);
    // One quote per lead product, and none names a person.
    expect(doc.body.textContent).not.toMatch(/Aldo|Chief of Staff/);
  });

  it('Integrations: a centred title and the logos, nothing else', async () => {
    const { default: Integrations } = await import('../../src/components/home/Integrations.astro');
    const { TOOLS } = await import('../../src/data/integrations');
    const doc = parse(await container.renderToString(Integrations));
    const text = (el: Element | null | undefined) => el?.textContent?.replace(/\s+/g, ' ').trim();
    const section = doc.querySelector('section')!;
    // In the calculator's place: the lighter ground after the dark products section.
    expect(section.id).toBe('integrations');
    expect(section.classList.contains('tone-surface')).toBe(true);
    expect(section.getAttribute('aria-labelledby')).toBe('integrations-title');
    expect(text(doc.querySelector('h2'))).toBe('Aldente fits the stack you run, so a rollout replaces nothing.');
    // The title stands in the middle, over the field of logos.
    expect(doc.querySelector('header.head')?.classList.contains('head--center')).toBe(true);

    // Eighteen systems, one tile each, three rows of six on a desktop. Each tile is the vendor's own logo
    // file with the vendor's name, never text standing in for a logo.
    const tiles = [...doc.querySelectorAll('.shelf__plane > li')];
    expect(tiles.map((t) => t.querySelector('img')?.getAttribute('alt'))).toEqual([
      'Toast', 'Square', 'PAR', '7shifts', 'Slack', 'UKG',
      'DoorDash', 'Uber Eats', 'Oracle', 'NCR Voyix', 'Restaurant365', 'Grubhub',
      'Revel', 'WhatsApp', 'ADP', 'MarketMan', 'Telegram', 'Lightspeed',
    ]);
    expect(tiles.map((t) => t.querySelector('img')?.getAttribute('alt'))).toEqual(TOOLS.map((tool) => tool.name));
    for (const tile of tiles) {
      expect(tile.querySelectorAll('img')).toHaveLength(1);
      const img = tile.querySelector('img')!;
      expect(img.getAttribute('src')).toMatch(/\.svg/);
      expect(Number(img.getAttribute('width'))).toBeGreaterThan(0);
      expect(Number(img.getAttribute('height'))).toBeGreaterThan(0);
      expect(text(tile)).toBe('');
    }
    expect(doc.querySelector('ul.shelf__plane')?.getAttribute('aria-label')).toBe('Systems Aldente works with');

    // Logos alone: no Aldente mark among them, no hub, no lines or arrows, no groups, no captions, no button.
    expect(doc.querySelectorAll('img')).toHaveLength(18);
    expect(doc.querySelector('[src*="aldente-mark"], [src*="aldente-wordmark"], [alt*="Aldente"]')).toBeNull();
    expect(doc.querySelector('h3, p, svg, a, .hub, .stack__hub, [class*="wire"], [class*="line"]')).toBeNull();
    // The only words are the pill and the title.
    expect(text(section)!.replace('Integrations', '').replace('Aldente fits the stack you run, so a rollout replaces nothing.', '').trim()).toBe('');
    expect(text(doc.querySelector('h2'))).not.toMatch(/\d/);
  });

  it('Home FAQ: the questions a buyer asks before booking', async () => {
    const { HOME_FAQ } = await import('../../src/data/site');
    expect(HOME_FAQ.map((f) => f.q)).toEqual([
      'What do we need to install?',
      'Does it work with our POS and delivery apps?',
      'Do staff have to change how they pack?',
      'How long until a location is live?',
      'Can we start with one location?',
      'What happens to our footage?',
    ]);
    const all = HOME_FAQ.map((f) => f.a).join(' ');
    // Pricing is not a home question, and the POS answer is plain: any POS system.
    expect(HOME_FAQ.map((f) => f.q).join(' ')).not.toMatch(/priced|pricing/i);
    expect(HOME_FAQ.find((f) => f.q.includes('POS'))?.a).toMatch(/^Yes\. Aldente works with any POS system\./);
    expect(all).not.toMatch(/tablet/i);
    expect(all).not.toMatch(/\$\d|500 ms|[Rr]eversed|won back/);
  });
});

describe('Product pills', () => {
  it('names the product a section belongs to', async () => {
    const doc = parse(await container.renderToString(SectionHeader, { props: { title: 'Every order checked', product: 'verify' } }));
    expect(doc.querySelector('.pill')?.textContent?.trim()).toBe('Aldente Verify');
  });

  it('leaves sections without a product unlabelled', async () => {
    const doc = parse(await container.renderToString(SectionHeader, { props: { title: 'Questions' } }));
    expect(doc.querySelector('.pill')).toBeNull();
  });

  it('gives topic sections a plain pill, as the decks do ("Customer results")', async () => {
    const doc = parse(await container.renderToString(SectionHeader, { props: { title: 'Results', label: 'Customer results' } }));
    const pill = doc.querySelector('.pill')!;
    expect(pill.textContent?.trim()).toBe('Customer results');
    expect(pill.classList.contains('pill--plain')).toBe(true);
    expect(pill.querySelector('svg, img')).toBeNull();
  });

  it('can rename a product pill and keep its cue ("Aldo in Slack")', async () => {
    const doc = parse(await container.renderToString(SectionHeader, { props: { title: 'Aldo', product: 'playbooks', label: 'Aldo in Slack' } }));
    const pill = doc.querySelector('.pill')!;
    expect(pill.textContent?.trim()).toBe('Aldo in Slack');
    expect(pill.querySelector('svg')).not.toBeNull();
  });

  it('names each home section above its title', async () => {
    const label = async (path: string) => {
      const { default: Section } = await import(/* @vite-ignore */ path);
      return parse(await container.renderToString(Section))
        .querySelector('.pill')
        ?.textContent?.trim();
    };
    expect(await label('../../src/components/home/ProductTour.astro')).toBe('Products');
    expect(await label('../../src/components/home/Problem.astro')).toBe('The problem');
    expect(await label('../../src/components/home/Results.astro')).toBe('Customer results');
    expect(await label('../../src/components/home/Integrations.astro')).toBe('Integrations');
    expect(await label('../../src/components/home/CaseStudy.astro')).toBe('Customer results');
    expect(await label('../../src/components/home/Voices.astro')).toBe('From our customers');
  });
});

describe('UI foundation', () => {
  it('Button: primary by default, link variant with an arrow, extra attributes passed through', async () => {
    const { default: Button } = await import('../../src/components/ui/Button.astro');
    const primary = parse(
      await container.renderToString(Button, { props: { href: '/demo', 'data-cta': 'hero' }, slots: { default: 'Book a live demo' } }),
    );
    const a = primary.querySelector('a')!;
    expect(a.className).toContain('btn--primary');
    expect(a.className).toContain('btn--md');
    expect(a.getAttribute('data-cta')).toBe('hero');
    expect(a.querySelector('svg')).toBeNull();

    const link = parse(
      await container.renderToString(Button, {
        props: { href: '/pricing', variant: 'link', size: 'sm' },
        slots: { default: 'Compare plans' },
      }),
    );
    expect(link.querySelector('a')!.className).toContain('btn--link');
    expect(link.querySelector('a')!.className).toContain('btn--sm');
    expect(link.querySelector('a svg.btn__arrow')).not.toBeNull();

    const plain = parse(await container.renderToString(Button, { props: { href: '/pricing', variant: 'link', arrow: false } }));
    expect(plain.querySelector('svg')).toBeNull();
  });

  it('Card: tone-aware surface with element, padding and radius options', async () => {
    const { default: Card } = await import('../../src/components/ui/Card.astro');
    const plain = parse(await container.renderToString(Card, { slots: { default: '<h3>Title</h3>' } }));
    const div = plain.querySelector('div.card')!;
    expect(div.className).toContain('card--pad-m');
    expect(div.className).toContain('card--r-l');
    expect(div.querySelector('h3')?.textContent).toBe('Title');

    const li = parse(
      await container.renderToString(Card, { props: { as: 'li', pad: 'l', radius: 'xl', id: 'plan-vision' } }),
    );
    const el = li.querySelector('li.card')!;
    expect(el.className).toContain('card--pad-l');
    expect(el.className).toContain('card--r-xl');
    expect(el.id).toBe('plan-vision');
  });

  it('SectionHeader: stands at the start of its row, or in the middle when asked', async () => {
    const start = parse(await container.renderToString(SectionHeader, { props: { title: 'Results' } }));
    expect(start.querySelector('header')?.classList.contains('head--center')).toBe(false);
    const centre = parse(await container.renderToString(SectionHeader, { props: { title: 'Results', align: 'center' } }));
    expect(centre.querySelector('header')?.classList.contains('head--center')).toBe(true);
  });

  it('SectionHeader: the pill, then the title; no eyebrow kicker on sections', async () => {
    const doc = parse(await container.renderToString(SectionHeader, { props: { title: 'Every order checked', product: 'verify' } }));
    const titles = doc.querySelector('.head__titles')!;
    expect(titles.firstElementChild?.classList.contains('pill')).toBe(true);
    expect(titles.querySelector('h2')?.textContent).toBe('Every order checked');
    expect(doc.querySelector('.eyebrow')).toBeNull();
  });

  it('PageHero: becomes a split layout only when the media slot is filled', async () => {
    const { default: PageHero } = await import('../../src/components/site/PageHero.astro');
    const text = parse(
      await container.renderToString(PageHero, {
        props: { title: 'Security', lead: 'Lead' },
        slots: { default: '<a href="/demo">Book</a>' },
      }),
    );
    expect(text.querySelector('.page-hero--split')).toBeNull();
    expect(text.querySelector('.page-hero__media')).toBeNull();
    expect(text.querySelector('.page-hero__extra a')?.getAttribute('href')).toBe('/demo');

    const split = parse(
      await container.renderToString(PageHero, {
        props: { title: 'Every order checked', product: 'verify' },
        slots: { default: '<a href="/demo">Book</a>', media: '<img src="/x.webp" alt="Tablet">' },
      }),
    );
    expect(split.querySelector('section.page-hero--split')).not.toBeNull();
    expect(split.querySelector('.page-hero__media img')?.getAttribute('alt')).toBe('Tablet');
    expect(split.querySelector('.page-hero__copy .pill')).not.toBeNull();
    expect(split.querySelector('.page-hero__copy .eyebrow')).toBeNull();
    expect(split.querySelector('.page-hero__copy h1')?.textContent).toBe('Every order checked');
  });
});

describe('Product hero media', () => {
  const heroImage = (doc: Document) => doc.querySelector('img')!;
  const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

  it('Detection: positions the box in % and places the label', async () => {
    const { default: Detection } = await import('../../src/components/product/Detection.astro');
    const doc = parse(
      await container.renderToString(Detection, { props: { tone: 'alert', label: 'Table 6', box: [26, 64, 34, 28], place: 'bottom-start' } }),
    );
    const det = doc.querySelector('.det')!;
    expect(det.getAttribute('style')).toBe('left:26%;top:64%;width:34%;height:28%');
    expect(det.className).toContain('det--alert');
    expect(det.className).toContain('det--bottom-start');
    expect(det.getAttribute('aria-hidden')).toBe('true');
    expect(text(det.querySelector('.det__label'))).toBe('Table 6');
  });

  it('VerifyHeroMedia: order 4821 checked against the POS, the 12:40 flag kept, verified at 12:41', async () => {
    const { default: VerifyHeroMedia } = await import('../../src/components/product/VerifyHeroMedia.astro');
    const doc = parse(await container.renderToString(VerifyHeroMedia));
    expect(text(doc.querySelector('.vh__head b'))).toBe('#4821');
    expect([...doc.querySelectorAll('.vh__name')].map(text)).toEqual(['Turkey sandwich', 'Fries', 'Drinks']);
    expect(text(doc.querySelector('.vh__item--flag .vh__flag'))).toBe('12:40 Add 1 drink');
    expect(text(doc.querySelector('.vh__status'))).toBe('Verified 12:41');
    expect(doc.querySelectorAll('.det')).toHaveLength(4);
    expect(heroImage(doc).getAttribute('loading')).toBe('eager');
    expect(heroImage(doc).getAttribute('fetchpriority')).toBe('high');
    expect(heroImage(doc).getAttribute('alt')).toMatch(/order 4821/);
  });

  it('AldoHeroMedia: a question and a numbered answer with the clip, at fixed times and no live clock', async () => {
    const { default: AldoHeroMedia } = await import('../../src/components/product/AldoHeroMedia.astro');
    const html = await container.renderToString(AldoHeroMedia);
    const doc = parse(html);
    expect(doc.querySelectorAll('.slack-message')).toHaveLength(2);
    expect(doc.querySelectorAll('.aldo-hero__answer li')).toHaveLength(3);
    expect(text(doc.querySelector('.aldo-hero__clip .slack-media__label'))).toBe('Cam 04 · Table 6');
    expect(doc.querySelector('.aldo-hero__clip img')?.getAttribute('loading')).toBe('eager');
    expect(doc.querySelector('.aldo-hero__clip img')?.getAttribute('fetchpriority')).toBe('high');
    expect(html).not.toContain('<live-clock');
  });

  it('PlaybookHeroMedia: each solution shows its asker and its Playbook as When, If, Then, Send to', async () => {
    const { default: PlaybookHeroMedia } = await import('../../src/components/product/PlaybookHeroMedia.astro');
    const { SOLUTIONS, solutionPlaybook } = await import('../../src/data/solutions');
    for (const solution of SOLUTIONS) {
      const playbook = solutionPlaybook(solution);
      const doc = parse(await container.renderToString(PlaybookHeroMedia, { props: { playbook, asker: solution.asker } }));
      expect(text(doc.querySelector('.pbh__meta b'))).toBe(solution.asker.role);
      expect(text(doc.querySelector('.pbh__request .slack-text'))).toBe(playbook.say);
      expect(text(doc.querySelector('.pbh__title'))).toBe(playbook.title);
      expect([...doc.querySelectorAll('.pbh__label')].map(text)).toEqual(['When', 'If', 'Then', 'Send to']);
      expect([...doc.querySelectorAll('.pbh__value')].map(text)).toEqual([
        playbook.trigger,
        playbook.condition,
        playbook.action,
        playbook.destination,
      ]);
      expect(text(doc.querySelector('.pbh__result'))).toBe(playbook.result);
    }
  });
});

describe('Icon', () => {
  it('draws thin lines at large sizes and heavier ones as it gets small, so every icon reads alike', async () => {
    const { default: Icon } = await import('../../src/components/ui/Icon.astro');
    const stroke = async (size?: number) =>
      parse(await container.renderToString(Icon, { props: { name: 'check', ...(size ? { size } : {}) } }))
        .querySelector('svg')
        ?.getAttribute('stroke-width');
    expect(await stroke()).toBe('1.75');
    expect(await stroke(22)).toBe('1.75');
    expect(await stroke(18)).toBe('2');
    expect(await stroke(16)).toBe('2');
    expect(await stroke(14)).toBe('2.5');
    expect(await stroke(12)).toBe('2.5');
  });
});

describe('Voices', () => {
  it('shows the featured quote and the two beside it', async () => {
    const doc = parse(await container.renderToString(Voices));
    expect(doc.querySelectorAll('blockquote')).toHaveLength(3);
    expect(doc.querySelector('.voices__side')?.querySelectorAll('figure')).toHaveLength(2);
    // The section holds customers' words only: the team line and its logos stand on the About page's top.
    expect(doc.querySelector('.team')).toBeNull();
    expect(doc.querySelectorAll('img')).toHaveLength(0);
  });

  it('quotes customers from different chain formats, never by name', async () => {
    const doc = parse(await container.renderToString(Voices, { props: { tone: 'dark' } }));
    expect(doc.querySelector('section')?.classList.contains('tone-dark')).toBe(true);
    expect([...doc.querySelectorAll('figcaption')].map((f) => f.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      'Director of OperationsMulti-brand restaurant group',
      'Head of Off-Premise · QSR chain',
      'VP of Operations · Fast-casual bowl chain',
    ]);
  });
});

describe('PlanGrid', () => {
  it('lists a plan for each set of products, then Enterprise, with no price or badge', async () => {
    const doc = parse(await container.renderToString(PlanGrid));
    const names = [...doc.querySelectorAll('.plan__name')].map((n) => n.textContent);
    // The lineup of 2026-11-25 in the products' order: Tab, the two at the packing station, Aldo, MCP/API.
    expect(names).toEqual(['Aldente Tab', 'Aldente Verify + Dispute', 'Aldo', 'Aldente MCP/API', 'Enterprise']);
    expect([...doc.querySelectorAll('.plan')].map((p) => p.classList.contains('plan--featured'))).toEqual([false, true, false, false, false]);
    expect(doc.body.textContent).not.toContain('Most chosen');
    expect(doc.body.textContent).not.toMatch(/\$\d|per location \/ month|free/i);
  });

  it('sells Aldo as a plan of its own: no plan says Aldo is included, and the strip that said so is gone', async () => {
    const doc = parse(await container.renderToString(PlanGrid));
    expect(doc.querySelector('.plan__aldo, .aldo-incl')).toBeNull();
    expect(doc.body.textContent).not.toMatch(/Aldente Playbooks|Aldo\s+included|included with/i);
    const aldo = [...doc.querySelectorAll('.plan')][2]!;
    expect([...aldo.querySelectorAll('.plan__features li')].map((li) => li.textContent?.trim().split(':')[0])).toEqual(
      expect.arrayContaining(['Search', 'Playbooks that alert the right person']),
    );
  });

  it('gives each plan one action: the booking button on the plans a chain buys, the dark button on MCP/API', async () => {
    const doc = parse(await container.renderToString(PlanGrid));
    const ctas = [...doc.querySelectorAll('.plan a.btn')];
    expect(ctas.map((a) => [a.textContent?.trim(), a.getAttribute('href')])).toEqual([
      ['Book a live demo', '/demo?plan=tab'],
      ['Book a live demo', '/demo?plan=verification'],
      ['Book a live demo', '/demo?plan=starter'],
      ['Get MCP/API access', '/demo?utm_medium=partner'],
      ['Talk to us', '/demo?plan=enterprise'],
    ]);
    const style = (a: Element) => [...a.classList].filter((c) => /^btn--/.test(c)).sort();
    expect(ctas.map(style)).toEqual([
      ['btn--md', 'btn--primary'],
      ['btn--md', 'btn--primary'],
      ['btn--md', 'btn--primary'],
      ['btn--dark', 'btn--md'],
      ['btn--md', 'btn--primary'],
    ]);
  });

  it('marks the two plans that close the grid as wide: MCP/API and Enterprise share the last row', async () => {
    const doc = parse(await container.renderToString(PlanGrid));
    expect([...doc.querySelectorAll('.plan')].map((p) => p.classList.contains('plan--wide'))).toEqual([false, false, false, true, true]);
  });
});

describe('Mobile layouts', () => {

  it('VisionCameras: four cameras in four parts of the restaurant, each with its boxes and one reading', async () => {
    const { default: VisionCameras } = await import('../../src/components/product/VisionCameras.astro');
    const doc = parse(await container.renderToString(VisionCameras));
    expect([...doc.querySelectorAll('.cam__id')].map((c) => (c.textContent ?? '').replace(/\s+/g, ' ').trim())).toEqual([
      'Cam 01 · Entrance',
      'Cam 02 · Counter',
      'Cam 04 · Dining room',
      'Cam 07 · Back door',
    ]);
    expect(doc.querySelectorAll('.cam .det').length).toBeGreaterThanOrEqual(4);
    expect(doc.querySelectorAll('.cam__reading b')).toHaveLength(4);
    for (const img of doc.querySelectorAll('.cam img')) expect(img.getAttribute('alt')).toMatch(/camera/i);
  });

  it('CookieConsent: one short, generic line and one row of choices, still a region named "Cookies"', async () => {
    const { default: CookieConsent } = await import('../../src/components/site/CookieConsent.astro');
    const doc = parse(await container.renderToString(CookieConsent));
    const region = doc.querySelector('cookie-consent section');
    expect(doc.getElementById(region?.getAttribute('aria-labelledby') ?? '')?.textContent).toBe('Cookies');
    // No vendor names in the pop-up: the cookie policy lists them.
    expect(doc.querySelector('.consent__text')?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'We use cookies to run this site and for marketing. Cookie policy',
    );
    expect(doc.body.textContent).not.toMatch(/RB2B|Calendly/);
    expect([...doc.querySelectorAll('.consent__actions button')].map((b) => b.getAttribute('data-consent'))).toEqual([
      'reject',
      'accept',
      'save',
      'settings',
    ]);
    // Marketing (Calendly) is the only choice.
    expect([...doc.querySelectorAll('[data-consent-settings] input[name]')].map((i) => i.getAttribute('name'))).toEqual(['marketing']);
  });

  it('OrderStory: the sticky visual is marked for <scroll-story>, and each step keeps its time and text together', async () => {
    const { default: OrderStory } = await import('../../src/components/home/OrderStory.astro');
    const doc = parse(await container.renderToString(OrderStory, { props: { title: 'How an order', muted: 'is verified.' } }));
    expect(doc.querySelectorAll('scroll-story [data-story-visual]')).toHaveLength(1);
    const steps = [...doc.querySelectorAll('[data-story-step]')];
    expect(steps).toHaveLength(5);
    for (const step of steps) expect(step.querySelector('.story__row > .story__marker + .story__text h3')).not.toBeNull();
  });
});

describe('Header', () => {
  const render = async (path: string) =>
    parse(await container.renderToString(Header, { request: new Request(`https://aldenteai.com${path}`) }));
  const text = (el: Element | null | undefined) => el?.textContent?.replace(/\s+/g, ' ').trim();
  // Every link in NAV_GROUPS, in header order: menu items first within their menu, then the direct links.
  const allHrefs = NAV_GROUPS.flatMap((group) => (isNavMenu(group) ? group.items.map((item) => item.href) : [group.href]));

  it('marks the current page in the built site too, where paths end in .html', async () => {
    const doc = await render('/pricing.html');
    const current = doc.querySelector('nav[aria-label="Main"] a[aria-current="page"]');
    expect(current?.getAttribute('href')).toBe('/pricing');
    expect(current?.classList.contains('is-active')).toBe(true);
  });

  it('lists Products and Solutions as dropdowns, then About us and Pricing', async () => {
    const doc = await render('/pricing');
    const desktop = doc.querySelector('nav[aria-label="Main"]')!;
    expect([...desktop.querySelectorAll('.nav__top')].map(text)).toEqual(['Products', 'Solutions', 'About us', 'Pricing']);
    expect([...desktop.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual(allHrefs);
    for (const button of desktop.querySelectorAll('button')) {
      expect(button.getAttribute('aria-expanded')).toBe('false');
      const panel = doc.getElementById(button.getAttribute('aria-controls')!);
      expect(panel?.closest('li')).toBe(button.closest('li'));
    }
    // Each dropdown row carries its one-line note.
    const verify = desktop.querySelector('a[href="/order-verification"]');
    expect(text(verify)).toBe('Aldente Verify Every order checked at the packing station');
  });

  it('marks the menu that holds a child page, and the child link inside it', async () => {
    const verify = await render('/order-verification');
    expect([...verify.querySelectorAll('nav[aria-label="Main"] .is-active')].map(text)).toEqual(['Products']);
    expect(verify.querySelector('#nav-products a[aria-current="page"]')?.getAttribute('href')).toBe('/order-verification');

    const tab = await render('/tab.html');
    expect([...tab.querySelectorAll('nav[aria-label="Main"] .is-active')].map(text)).toEqual(['Products']);
    expect(tab.querySelector('#nav-products a[aria-current="page"]')?.getAttribute('href')).toBe('/tab');

    const home = await render('/');
    expect(home.querySelectorAll('.is-active, [aria-current]')).toHaveLength(0);
  });

  it('groups the mobile menu the same way, behind a closed toggle', async () => {
    const doc = await render('/pricing');
    expect(doc.querySelector('button[aria-controls="mobile-menu"]')?.getAttribute('aria-expanded')).toBe('false');
    const menu = doc.getElementById('mobile-menu')!;
    expect(menu.hasAttribute('hidden')).toBe(true);
    expect(menu.querySelector('[data-menu-panel]')).not.toBeNull();
    const mobile = menu.querySelector('nav[aria-label="Mobile"]')!;
    expect([...mobile.querySelectorAll('.mmenu__title')].map(text)).toEqual(['Products', 'Solutions']);
    const links = [...mobile.querySelectorAll('a')];
    expect(links.map((a) => a.getAttribute('href'))).toEqual([...allHrefs, '/demo']);
    expect(text(links.at(-1))).toBe('Book a live demo');
    expect(mobile.querySelector('a[aria-current="page"]')?.getAttribute('href')).toBe('/pricing');
  });

  it('books with a 44px header button, which jumps to the calendar on the booking page', async () => {
    const pricing = await render('/pricing');
    const cta = pricing.querySelector('.header__cta')!;
    expect(cta.classList.contains('btn--sm')).toBe(true);
    expect(cta.classList.contains('btn--primary')).toBe(true);
    expect(cta.getAttribute('href')).toBe('/demo');

    const demo = await render('/demo');
    const book = [...demo.querySelectorAll('a.btn')].filter((a) => text(a) === 'Book a live demo');
    expect(book.map((a) => a.getAttribute('href'))).toEqual(['#schedule', '#schedule']);
  });
});

describe('Footer', () => {
  it('renders the Legal column and keeps only the copyright and the cookie button in the legal row', async () => {
    const { default: Footer } = await import('../../src/components/site/Footer.astro');
    const doc = parse(await container.renderToString(Footer));
    const cols = doc.querySelector('nav[aria-label="Footer"]')!;
    expect([...cols.querySelectorAll('h2')].map((h) => h.textContent)).toEqual(FOOTER.map((col) => col.title));
    const legal = [...cols.querySelectorAll('div')].find((col) => col.querySelector('h2')?.textContent === 'Legal')!;
    expect([...legal.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual(['/privacy', '/terms', '/cookies']);
    const row = doc.querySelector('.footer__legal')!;
    expect(row.querySelectorAll('a')).toHaveLength(0);
    expect(row.querySelector('button[data-cookie-settings]')?.textContent).toBe('Cookie settings');
    expect(row.textContent).not.toMatch(/SOC 2|GDPR|Encrypted at rest/);
    // The divider sits inside the container's padding, so it spans the text column only.
    expect(row.parentElement?.classList.contains('container')).toBe(true);
    expect(row.classList.contains('container')).toBe(false);
  });

  it('is one ruled grid: the brand cell with its contacts, then the four link columns', async () => {
    const { default: Footer } = await import('../../src/components/site/Footer.astro');
    const doc = parse(await container.renderToString(Footer));
    const grid = doc.querySelector('.footer__grid')!;
    expect([...grid.children].map((c) => c.className.split(' ')[0])).toEqual(['footer__brand', 'footer__cols']);
    // Three ways to reach us, each a row with its icon: no pill button among them.
    const contacts = [...grid.querySelectorAll('.footer__contacts a')];
    expect(contacts.map((a) => a.getAttribute('href'))).toEqual(['mailto:support@aldenteai.com', SITE.phoneHref, SITE.linkedin]);
    expect(contacts.every((a) => a.querySelector('svg'))).toBe(true);
    expect(doc.querySelector('.footer__social')).toBeNull();
    // The four link columns. The five product links are plain names: no icon stands before them (owner, 2026-12-02).
    const columns = [...grid.querySelectorAll('.footer__cols > div')];
    expect(columns.map((col) => col.querySelector('h2')?.textContent)).toEqual(['Products', 'Solutions', 'Company', 'Legal']);
    const product = columns[0]!;
    expect([...product.querySelectorAll('a')].map((a) => a.textContent?.trim())).toEqual([
      'Aldente Tab',
      'Aldente Verify',
      'Aldente Dispute',
      'Aldo',
      'Aldente MCP/API',
    ]);
    expect(product.querySelectorAll('svg')).toHaveLength(0);
    expect(grid.querySelectorAll('.footer__cols svg')).toHaveLength(0);
    // The wordmark is decoration.
    expect(doc.querySelector('.footer__mark')?.getAttribute('aria-hidden')).toBe('true');
  });
});

describe('Aldente Verify', () => {
  it('shows both loops, each ending on its result', async () => {
    const { default: VerifyLoops } = await import('../../src/components/product/VerifyLoops.astro');
    const doc = parse(await container.renderToString(VerifyLoops));
    expect([...doc.querySelectorAll('.loop__title')].map((t) => t.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      '1. Aldente Verify',
      '2. Aldente Dispute',
    ]);
    expect([...doc.querySelectorAll('.loop__result b')].map((b) => b.textContent)).toEqual(['~87%', 'Ready']);
  });

  it('tells Aldente Dispute in four steps under its own pill and ships the finished story for no-JS and reduced motion', async () => {
    const { default: DisputeRecover } = await import('../../src/components/product/DisputeRecover.astro');
    const doc = parse(await container.renderToString(DisputeRecover));
    expect(doc.querySelector('section')?.id).toBe('dispute');
    expect(doc.querySelector('.pill')?.textContent?.trim()).toBe('Aldente Dispute');
    expect([...doc.querySelectorAll('.dispute__copy b')].map((b) => b.textContent)).toEqual([
      'Claim comes in',
      'Clip found',
      'Evidence pack built',
      'Evidence ready',
    ]);
    expect(doc.body.textContent).not.toMatch(/[Rr]eversed|[Ww]on back|returned to/);
    const beats = doc.querySelector('scroll-beats')!;
    expect(beats.getAttribute('data-beats')).toBe('4');
    expect(beats.getAttribute('data-beat')).toBe('4');
  });
});

describe('How we start', () => {
  it('lists the rollout weeks from one source, as cards or as a list', async () => {
    const { default: RolloutWeeks } = await import('../../src/components/ui/RolloutWeeks.astro');
    const { ROLLOUT } = await import('../../src/data/rollout');
    const cards = parse(await container.renderToString(RolloutWeeks));
    expect([...cards.querySelectorAll('.weeks > li .weeks__when')].map((w) => w.textContent)).toEqual(ROLLOUT.map((w) => w.when));
    const list = parse(await container.renderToString(RolloutWeeks, { props: { layout: 'list' } }));
    expect(list.querySelectorAll('.steps > li')).toHaveLength(ROLLOUT.length);
  });
});

describe('Home chapter sheets (v2 prototype)', () => {
  /** The class each part of a sheet carries, in the order a phone and a screen reader meet them. */
  const parts = (sheet: Element) => [...sheet.children].map((part) => part.className.split(' ')[0]);

  it('Sheet: one Card, its parts in one order, and no part without content', async () => {
    const { default: Sheet } = await import('../../src/components/ui/Sheet.astro');
    const full = parse(
      await container.renderToString(Sheet, {
        props: { id: 'demo' },
        slots: { head: '<h3>Promise</h3>', media: '<video></video>', features: '<ul></ul>', foot: '<p>87%</p>', link: '<a href="/x">See</a>' },
      }),
    );
    const sheet = full.querySelector('.sheet')!;
    expect(sheet.tagName).toBe('ARTICLE');
    expect(sheet.id).toBe('demo');
    // The clip's shape sets the grid; a landscape clip is the default.
    expect([...sheet.classList]).toEqual(expect.arrayContaining(['card', 'card--pad-l', 'card--r-xl', 'sheet--landscape']));
    expect(parts(sheet)).toEqual(['sheet__head', 'sheet__media', 'sheet__features', 'sheet__foot', 'sheet__link']);

    const bare = parse(
      await container.renderToString(Sheet, { props: { as: 'div', shape: 'panorama' }, slots: { head: '<h2>Claim</h2>', media: '<video></video>' } }),
    );
    const plain = bare.querySelector('.sheet')!;
    expect(plain.tagName).toBe('DIV');
    expect(plain.classList.contains('sheet--panorama')).toBe(true);
    expect(parts(plain)).toEqual(['sheet__head', 'sheet__media']);
    // A dark stage for a light clip is asked for, never the default.
    expect(plain.querySelector('.sheet__media--stage')).toBeNull();
    const staged = parse(await container.renderToString(Sheet, { props: { stage: true }, slots: { head: '<h2>Claim</h2>', media: '<video></video>' } }));
    expect(staged.querySelector('.sheet__media.sheet__media--stage video')).not.toBeNull();
  });

  it('shows each order product as one sheet: the promise, the clip, three features in a row, the figure, then one link', async () => {
    const { default: Orders } = await import('../../src/components/home/Orders.astro');
    const doc = parse(await container.renderToString(Orders));
    const sheets = [...doc.querySelectorAll('article.sheet')];
    expect(sheets.map((sheet) => sheet.id)).toEqual(['tab', 'verify', 'dispute']);
    for (const sheet of sheets) {
      // One Card holds the whole product, and nothing inside it is boxed again.
      expect(sheet.classList.contains('card'), sheet.id).toBe(true);
      expect(sheet.classList.contains('sheet--landscape'), sheet.id).toBe(true);
      expect(sheet.querySelectorAll('.card')).toHaveLength(0);
      expect(parts(sheet)).toEqual(['sheet__head', 'sheet__media', 'sheet__features', 'sheet__foot', 'sheet__link']);
      expect(sheet.querySelector('.sheet__head h3')?.id).toBe(sheet.getAttribute('aria-labelledby'));
      expect(sheet.querySelectorAll('video')).toHaveLength(1);
      expect(sheet.querySelectorAll('.sheet__features .features--row > li')).toHaveLength(3);
      // Names alone: no line under a feature here.
      expect(sheet.querySelectorAll('.features__text > span')).toHaveLength(0);
      expect(sheet.querySelector('.sheet__foot b')?.textContent).toMatch(/\d/);
      expect(sheet.querySelectorAll('a[href]')).toHaveLength(1);
    }
    expect(sheets.map((sheet) => sheet.querySelector('.sheet__link a')?.textContent?.trim())).toEqual([
      'See Aldente Tab',
      'See Aldente Verify',
      'See Aldente Dispute',
    ]);
  });

  it('Aldo is one sheet: the title, the chat clip, Search and Playbooks in a row, three questions, then one link', async () => {
    const { default: Aldo } = await import('../../src/components/home/Aldo.astro');
    const doc = parse(await container.renderToString(Aldo));
    const section = doc.querySelector('section#aldo')!;
    expect(section.getAttribute('aria-labelledby')).toBe('aldo-title');
    const sheets = section.querySelectorAll('.sheet');
    expect(sheets).toHaveLength(1);
    const sheet = sheets[0]!;
    // The section is the landmark; the sheet is its one box, shaped for a tall clip.
    expect(sheet.tagName).toBe('DIV');
    expect([...sheet.classList]).toEqual(expect.arrayContaining(['card', 'sheet--portrait']));
    expect(sheet.querySelectorAll('.card')).toHaveLength(0);
    expect(parts(sheet)).toEqual(['sheet__head', 'sheet__media', 'sheet__features', 'sheet__foot', 'sheet__link']);
    const title = sheet.querySelector('.sheet__head h2#aldo-title')!;
    expect(title.textContent?.replace(/\s+/g, ' ').trim()).toBe('Aldo, your chief of staff. Always on, never blinking.');
    expect(sheet.querySelector('.sheet__head .pill')?.textContent?.trim()).toBe('Aldo');
    // The white Slack window stands on the sheet's dark stage.
    expect([...sheet.querySelectorAll('.sheet__media--stage video')].map((video) => video.getAttribute('src'))).toEqual([clip('aldo-chat')]);
    // The two functions, each with its one line.
    const modes = [...sheet.querySelectorAll('.sheet__features .features--row > li')];
    expect(modes.map((mode) => mode.querySelector('b')?.textContent)).toEqual(['Search', 'Playbooks']);
    expect(sheet.querySelectorAll('.sheet__features .features__text > span')).toHaveLength(2);
    expect(sheet.querySelectorAll('.sheet__foot li')).toHaveLength(3);
    const links = [...sheet.querySelectorAll('a[href]')];
    expect(links.map((link) => [link.textContent?.trim(), link.getAttribute('href')])).toEqual([['See Aldo', '/playbooks']]);
    expect(links[0]!.closest('.sheet__link')).not.toBeNull();
  });

  it('Aldente MCP/API is one sheet: the title, the wide clip and its phone cut, who it is for, then one button', async () => {
    const { default: McpApi } = await import('../../src/components/home/McpApi.astro');
    const doc = parse(await container.renderToString(McpApi));
    const section = doc.querySelector('section#mcp-api')!;
    expect(section.getAttribute('aria-labelledby')).toBe('mcp-api-title');
    const sheets = section.querySelectorAll('.sheet');
    expect(sheets).toHaveLength(1);
    const sheet = sheets[0]!;
    expect(sheet.tagName).toBe('DIV');
    expect([...sheet.classList]).toEqual(expect.arrayContaining(['card', 'sheet--panorama']));
    expect(sheet.querySelectorAll('.card')).toHaveLength(0);
    // No feature row: the title names the three ways in and the clip shows them.
    expect(parts(sheet)).toEqual(['sheet__head', 'sheet__media', 'sheet__foot', 'sheet__link']);
    const title = sheet.querySelector('.sheet__head h2#mcp-api-title')!;
    expect(title.textContent?.replace(/\s+/g, ' ').trim()).toBe('Give your software and AI agents eyes in every store. By webhook, API call or MCP.');
    expect(sheet.querySelector('.sheet__head .pill')?.textContent?.trim()).toBe('Aldente MCP/API');
    expect([...sheet.querySelectorAll('.sheet__media video')].map((video) => video.getAttribute('src'))).toEqual([clip('mcp-api'), clip('mcp-api-tall')]);
    expect(sheet.querySelector('.sheet__media--stage')).toBeNull();
    expect(sheet.querySelector('.sheet__foot')?.textContent?.trim()).toBe('For POS, ordering, kiosk and delivery platforms, and for AI agents such as Claude.');
    const links = [...sheet.querySelectorAll('a[href]')];
    expect(links.map((link) => link.textContent?.trim())).toEqual(['Get MCP/API access']);
    expect(links[0]!.getAttribute('href')).toContain('utm_medium=partner');
    expect(links[0]!.closest('.sheet__link')).not.toBeNull();
    // The section's words are inside the sheet: nothing stands loose around it.
    expect(section.querySelectorAll('.container > *')).toHaveLength(1);
  });

  it('FeatureList: a column by default, a row on request, with the same items', async () => {
    const { default: FeatureList } = await import('../../src/components/ui/FeatureList.astro');
    const items = [
      { icon: 'receipt', title: 'Reads the ticket' },
      { icon: 'video', title: 'A clip for every order', text: 'Saved to the order.' },
    ];
    const column = parse(await container.renderToString(FeatureList, { props: { items } }));
    expect(column.querySelector('.features')?.classList.contains('features--row')).toBe(false);
    expect([...column.querySelectorAll('.features > li b')].map((b) => b.textContent)).toEqual(['Reads the ticket', 'A clip for every order']);
    expect(column.querySelectorAll('.features__text > span')).toHaveLength(1);
    const row = parse(await container.renderToString(FeatureList, { props: { items, layout: 'row' } }));
    expect(row.querySelector('.features')?.classList.contains('features--row')).toBe(true);
    expect(row.querySelectorAll('.features > li')).toHaveLength(2);
    // A list whose items carry a line says so, and a row then sets each name level with its tile's top.
    expect(row.querySelector('.features')?.classList.contains('features--lined')).toBe(true);
    const names = parse(await container.renderToString(FeatureList, { props: { items: [{ icon: 'receipt', title: 'Reads the ticket' }], layout: 'row' } }));
    expect(names.querySelector('.features')?.classList.contains('features--lined')).toBe(false);
  });
});
