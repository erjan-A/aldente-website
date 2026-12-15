import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { Window } from 'happy-dom';
import { beforeAll, describe, expect, it } from 'vitest';

let container: AstroContainer;

beforeAll(async () => {
  // BaseLayout builds canonical and og:image URLs from the site, as in astro.config.
  container = await AstroContainer.create({ astroConfig: { site: 'https://aldenteai.com' } });
});

const parser = new new Window().DOMParser();
const parse = (html: string) => parser.parseFromString(html, 'text/html') as unknown as Document;
const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

const page = async (path: string, file: string) => {
  const { default: Page } = await import(`../../src/pages/${file}.astro`);
  return parse(await container.renderToString(Page, { request: new Request(`https://aldenteai.com${path}`) }));
};

describe('Cookie policy', () => {
  it('uses the legal page layout and keeps every category and note', async () => {
    const doc = await page('/cookies', 'cookies');
    expect(text(doc.querySelector('h1'))).toBe('Cookie policy. Kept short.');
    expect(text(doc.querySelector('.page-hero__lead'))).toMatch(/Updated 11\sDecember 2026\.$/);
    const sections = [...doc.querySelectorAll('.legal__section h2')];
    expect(sections.map(text)).toEqual(['Necessary', 'Marketing', 'Visit counting', 'Other sites', 'Change your mind', 'Questions']);
    expect([...doc.querySelectorAll('.legal__toc a')].map((a) => a.getAttribute('href'))).toEqual(sections.map((h) => `#${h.id}`));
    // Each category still answers what, why and for how long.
    for (const id of ['necessary', 'marketing', 'visit-counting']) {
      const section = doc.getElementById(id)!.closest('section')!;
      expect([...section.querySelectorAll('dt')].map(text)).toEqual(['What', 'Why', 'How long']);
    }
    expect(text(doc.getElementById('necessary')!.closest('section'))).toContain('“aldente-consent” in your browser’s local storage.');
    // The games and the pop-up keep a little too, and say so.
    expect(text(doc.getElementById('necessary')!.closest('section'))).toContain('Our game at /play keeps your progress, your sound setting and your language choice in local storage');
    expect(text(doc.getElementById('necessary')!.closest('section'))).toContain('Our game at /dinesday keeps your side, your progress and your sound setting the same way.');
    expect(text(doc.getElementById('necessary')!.closest('section'))).toContain('remembers that you have seen a pop-up');
    // Apollo's tracker: what its script stores, the one cookie its servers set, and where to ask for removal.
    const other = text(doc.getElementById('other-sites')!.closest('section'));
    expect(other).toContain('Apollo.io, our sales data provider, recognises the companies that visit this site, for sales.');
    expect(other).toContain('Its script stores an anonymous ID in your browser’s local storage, and its servers set a short-lived security cookie (Cloudflare’s “__cf_bm”).');
    expect(other).not.toContain('sets no cookies');
    // RB2B's script left the site on 2026-12-01, and its paragraph with it.
    expect(text(doc.body)).not.toMatch(/RB2B|retention\.com/);
    expect(doc.querySelector('.legal__prose a[href="https://www.apollo.io/privacy-policy/remove"]')).not.toBeNull();
    expect(doc.querySelector('.legal__prose button[data-cookie-settings]')).not.toBeNull();
    expect(text(doc.getElementById('change-your-mind')!.closest('section'))).toContain('Open cookie settings at any time');
    expect(doc.querySelector('.legal__prose a[href="mailto:support@aldenteai.com"]')).not.toBeNull();
  });
});

describe('Privacy policy', () => {
  it('names Apollo.io where it lists who recognises visitors, and RB2B nowhere', async () => {
    const doc = await page('/privacy', 'privacy');
    const section = (id: string) => text(doc.getElementById(id)!.closest('section'));
    expect(text(doc.querySelector('.legal__summary'))).toContain('Apollo.io, a provider we use, recognises the companies that visit this site, for sales.');
    expect(section('information-we-collect')).toContain('Its script stores an anonymous ID in your browser’s local storage and sends Apollo.io the pages you visit.');
    expect(section('how-we-use-it')).toContain('recognise the companies that visit this website and contact them about Aldente');
    expect(section('sharing')).toContain('Apollo.io, to recognise the companies that visit this website, for sales.');
    expect(doc.querySelector('.legal__prose a[href="https://www.apollo.io/privacy-policy/remove"]')).not.toBeNull();
    // RB2B's script left the site on 2026-12-01: no line about it, its opt-out pages or email matching stays.
    expect(text(doc.body)).not.toMatch(/RB2B|retention\.com|data partners|association with your email/);
  });
});

describe('Page heroes', () => {
  it('404: the page-hero title size and the hero button size', async () => {
    const doc = await page('/404', '404');
    expect(text(doc.querySelector('h1'))).toBe('Aldo looked everywhere. This page isn’t here.');
    const buttons = [...doc.querySelectorAll('.missing__actions a.btn')];
    expect(buttons.map((b) => [text(b), b.getAttribute('href')])).toEqual([
      ['Book a live demo', '/demo'],
      ['Back to the home page', '/'],
    ]);
    for (const b of buttons) expect(b.classList.contains('btn--lg')).toBe(true);
  });

  it('Aldente Verify: the pricing link reads "Compare plans", as everywhere else', async () => {
    const doc = await page('/order-verification', 'order-verification');
    const ctas = [...doc.querySelectorAll('.page-hero__extra a.btn')];
    expect(ctas.map(text)).toEqual(['Book a live demo', 'Compare plans']);
    expect(ctas[1]!.getAttribute('href')).toBe('/pricing');
    expect(ctas.filter((a) => a.classList.contains('btn--primary')).map(text)).toEqual(['Book a live demo']);
  });
});

describe('About us', () => {
  it('opens with the claim beside a loose pile of photos, then says who we are, with the logos', async () => {
    const doc = await page('/company', 'company');
    const sections = [...doc.querySelectorAll('main > section')].map((s) => s.className.split(' ')[0]);
    // Who we are, where we are today, what customers say, then the two ways to reach us. The problem
    // section is off the page (owner, 2026-12-02).
    expect(sections).toEqual(['page-hero', 'crew', 'so-far', 'voices', 'careers', 'cta']);
    expect(doc.querySelector('.problem')).toBeNull();
    const hero = doc.querySelector('.page-hero')!;
    expect(hero.classList.contains('page-hero--beside')).toBe(true);
    // The claim is about how we work, as the photos beside it show (owner, 2026-12-02: copy rewritten).
    expect(text(hero.querySelector('h1'))).toBe('Built in restaurant kitchens, for the people who run them.');
    expect(text(hero.querySelector('.page-hero__lead'))).toBe(
      'Aldente is vision AI for restaurant chains. It checks every order before it leaves, builds the evidence pack for each refund claim and rings up orders while staff build them.',
    );
    // The pile: real photos, each described, each with its own place and its own turn (owner, 2026-12-02).
    const prints = [...hero.querySelectorAll('.page-hero__media .pile__print')];
    expect(prints.length).toBeGreaterThanOrEqual(5);
    for (const print of prints) expect(print.querySelector('img')!.getAttribute('alt')!.length).toBeGreaterThan(20);
    const turns = prints.map((print) => print.getAttribute('style')!.match(/--turn:(-?[\d.]+)deg/)![1]);
    expect(new Set(turns).size).toBe(turns.length);
    expect(turns.every((turn) => Math.abs(Number(turn)) <= 9)).toBe(true);
    // The team line stands near the top, once: the hero's lead and the customers' section do not repeat it.
    const crew = doc.querySelector('.crew')!;
    expect(text(crew.querySelector('h2'))).toBe('Restaurant operators and engineers from the best in both.');
    expect(text(crew.querySelector('.head__lead'))).toBe('We ran operations at P.F. Chang’s and KFC, and built technology at Apple, LinkedIn and NVIDIA.');
    expect([...crew.querySelectorAll('.crew__logos img')].map((img) => img.getAttribute('alt'))).toEqual([
      'P.F. Chang’s',
      'KFC',
      'LinkedIn',
      'Apple',
      'NVIDIA',
      'Carnegie Mellon University',
      'United Nations',
    ]);
    // Each logo's place carries the width the logo is drawn at, so a row can share its width out.
    for (const item of crew.querySelectorAll('.crew__logos li')) expect(item.getAttribute('style')).toMatch(/--w:\s*\d+/);
    expect(text(hero.querySelector('.page-hero__lead'))).not.toMatch(/operators and engineers/);
    expect(doc.querySelector('.voices .team')).toBeNull();
    // The figures in their public form, as on the home page's proof line.
    expect(text(doc.querySelector('.so-far'))).toBe('Today Aldente runs in 200+ restaurant locations, with 2M+ orders served. At one location, wrong orders fell by ~87%.');
    expect(text(doc.querySelector('.careers p'))).toBe('We’re hiring engineers and operators who like to work close to the kitchen. Write to support@aldenteai.com.');
  });
});

describe('Sticky booking button', () => {
  it('stands on every page but the booking page: a link that works without scripts, and a calendar that waits', async () => {
    const doc = await page('/order-verification', 'order-verification');
    const sticky = doc.querySelector('book-demo')!;
    const link = sticky.querySelector('a[data-book]')!;
    expect(text(link)).toBe('Book a live demo');
    expect(link.getAttribute('href')).toBe('/demo');
    expect(link.classList.contains('btn--primary')).toBe(true);
    expect(link.getAttribute('aria-haspopup')).toBe('dialog');
    // The funnel names it apart from the page's other booking buttons.
    expect(sticky.getAttribute('data-section')).toBe('sticky button');
    // It steps aside for the closing band and the footer.
    for (const selector of sticky.getAttribute('data-yield')!.split(',')) expect(doc.querySelector(selector.trim()), selector).not.toBeNull();

    // The calendar is in the page closed, and asks Calendly for nothing until it is opened.
    const dialog = sticky.querySelector('dialog')!;
    expect(dialog.hasAttribute('open')).toBe(false);
    expect(text(doc.getElementById(dialog.getAttribute('aria-labelledby')!))).toBe('Pick a time');
    const embed = dialog.querySelector('calendly-embed')!;
    expect(embed.hasAttribute('data-lazy')).toBe(true);
    expect(embed.getAttribute('data-url')).toBe('https://calendly.com/aldenteai/30min');
    expect(dialog.querySelector('iframe')).toBeNull();
    expect(text(dialog.querySelector('[data-book-close]'))).toBe('Close');
    // One id each: the dialog's parts never repeat an id of the page.
    const ids = [...doc.querySelectorAll('[id]')].map((el) => el.id);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
  });

  it('is left out of the booking page, whose calendar loads with the page', async () => {
    const demo = await page('/demo', 'demo');
    expect(demo.querySelector('book-demo')).toBeNull();
    const embed = demo.querySelector('#schedule calendly-embed')!;
    expect(embed.hasAttribute('data-lazy')).toBe(false);
    expect(text(demo.getElementById('schedule-title'))).toBe('Pick a time');
    expect(demo.querySelector('#schedule [data-book-close]')).toBeNull();
  });
});
