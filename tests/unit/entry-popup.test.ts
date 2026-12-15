import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { Window } from 'happy-dom';
import { beforeAll, describe, expect, it } from 'vitest';
import EntryPopup from '../../src/components/site/EntryPopup.astro';
import { POPUP } from '../../src/data/popup';
import { ANNOUNCEMENT } from '../../src/data/site';
import { clip } from '../../src/lib/media';
import { popupActive } from '../../src/lib/popup';

let container: AstroContainer;

beforeAll(async () => {
  container = await AstroContainer.create({ astroConfig: { site: 'https://aldenteai.com' } });
});

const parser = new new Window().DOMParser();
const parse = (html: string) => parser.parseFromString(html, 'text/html') as unknown as Document;
const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

describe('Entry popup', () => {
  it('is the game DinesDay, from Wednesday 16 December 08:00 to Monday 21 December 08:00, Almaty time', () => {
    const [from, until] = [Date.parse(POPUP!.from), Date.parse(POPUP!.until)];
    // Almaty is UTC+5 all year. The first moment is inside; the minute before it is not.
    expect(from).toBe(Date.parse('2026-12-16T08:00:00+05:00'));
    expect(until).toBe(Date.parse('2026-12-21T08:00:00+05:00'));
    expect(popupActive(POPUP!, Date.parse('2026-12-16T07:59:00+05:00'))).toBe(false);
    expect(popupActive(POPUP!, from)).toBe(true);
    expect(popupActive(POPUP!, Date.parse('2026-12-21T07:59:00+05:00'))).toBe(true);
    expect(popupActive(POPUP!, until)).toBe(false);
    const almaty = (time: number) => new Date(time).toLocaleString('en-GB', { timeZone: 'Asia/Almaty', weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
    expect(almaty(from)).toBe('Wednesday 16 December at 08:00');
    expect(almaty(until)).toBe('Monday 21 December at 08:00');
    expect(POPUP!.href).toBe('/dinesday');
    // The booking page is never covered.
    expect(POPUP!.skip).toContain('/demo');
  });

  it('hands its days and its rules to <entry-popup>, closed in the page', async () => {
    const doc = parse(await container.renderToString(EntryPopup));
    const popup = doc.querySelector('entry-popup')!;
    expect(popup.getAttribute('data-id')).toBe(POPUP!.id);
    expect(popup.getAttribute('data-from')).toBe(POPUP!.from);
    expect(popup.getAttribute('data-until')).toBe(POPUP!.until);
    expect(popup.getAttribute('data-skip')).toBe('/demo');
    const dialog = popup.querySelector('dialog')!;
    expect(dialog.hasAttribute('open')).toBe(false);
    expect(dialog.getAttribute('aria-label')).toBe('DinesDay, a free game by Aldente AI');
    // It can take focus itself when it opens.
    expect(dialog.getAttribute('tabindex')).toBe('-1');
  });

  it('is one card: Close first, the intro clip, a title, one line and one action', async () => {
    const doc = parse(await container.renderToString(EntryPopup));
    const card = doc.querySelector('dialog > .card')!;
    expect([...card.children].map((el) => el.tagName)).toEqual(['BUTTON', 'A', 'DIV']);
    expect(text(card.querySelector('[data-popup-close]'))).toBe('Close');
    expect(text(card.querySelector('h2'))).toBe(POPUP!.title);
    expect(text(card.querySelector('.popup__line'))).toBe(POPUP!.line);

    // The action is the dark button: orange stays with booking.
    const links = [...card.querySelectorAll('.popup__words a')];
    expect(links).toHaveLength(1);
    expect(text(links[0])).toBe('Play now');
    expect(links[0]!.getAttribute('href')).toBe('/dinesday');
    expect(links[0]!.hasAttribute('data-popup-go')).toBe(true);
    expect([...links[0]!.classList].filter((c) => /^btn--/.test(c)).sort()).toEqual(['btn--dark', 'btn--md']);
  });

  it('shows the game’s intro as a silent clip over its still, fetched only when the popup opens', async () => {
    const doc = parse(await container.renderToString(EntryPopup));
    const art = doc.querySelector('.popup__art')!;
    // A click on the clip opens the game too, without a second link for the keyboard or a screen reader.
    expect(art.getAttribute('href')).toBe('/dinesday');
    expect(art.getAttribute('tabindex')).toBe('-1');
    expect(art.getAttribute('aria-hidden')).toBe('true');
    const img = art.querySelector('img')!;
    expect(img.getAttribute('alt')).toBe('');
    expect(img.getAttribute('loading')).toBe('lazy');
    const video = art.querySelector('video')!;
    expect(video.getAttribute('src')).toBe(clip('dinesday-intro'));
    for (const attr of ['muted', 'loop', 'playsinline']) expect(video.hasAttribute(attr), attr).toBe(true);
    expect(video.getAttribute('preload')).toBe('none');
    for (const attr of ['autoplay', 'controls']) expect(video.hasAttribute(attr), attr).toBe(false);
    // The still and the clip are one shape, four to five.
    for (const el of [img, video]) expect(Number(el.getAttribute('width')) / Number(el.getAttribute('height'))).toBeCloseTo(4 / 5, 2);
  });

  it('is on every page of the site, once, and leaves the news bar as it was', async () => {
    const { default: Page } = await import('../../src/pages/404.astro');
    const doc = parse(await container.renderToString(Page, { request: new Request('https://aldenteai.com/404') }));
    expect(doc.querySelectorAll('entry-popup')).toHaveLength(1);
    const bar = doc.querySelector('aside[aria-label="Announcement"]')!;
    expect(text(bar.querySelector('.announce__text'))).toBe(ANNOUNCEMENT!.text);
  });
});
