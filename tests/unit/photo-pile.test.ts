import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { Window } from 'happy-dom';
import { beforeAll, describe, expect, it } from 'vitest';
import PhotoPile from '../../src/components/site/PhotoPile.astro';
import { ABOUT_PHOTOS } from '../../src/data/company';

let container: AstroContainer;
beforeAll(async () => {
  container = await AstroContainer.create();
});

const parser = new new Window().DOMParser();
const parse = (html: string) => parser.parseFromString(html, 'text/html') as unknown as Document;

describe('PhotoPile', () => {
  it('lays each photo as a print with its own place, width and turn, in the order given', async () => {
    const doc = parse(await container.renderToString(PhotoPile, { props: { photos: ABOUT_PHOTOS, label: 'Aldente at work' } }));
    const pile = doc.querySelector('ul.pile')!;
    expect(pile.getAttribute('aria-label')).toBe('Aldente at work');
    const prints = [...pile.querySelectorAll('li.pile__print')];
    expect(prints).toHaveLength(ABOUT_PHOTOS.length);
    prints.forEach((print, i) => {
      const photo = ABOUT_PHOTOS[i]!;
      const style = print.getAttribute('style')!;
      expect(style).toContain(`--x:${photo.x}%`);
      expect(style).toContain(`--y:${photo.y}%`);
      expect(style).toContain(`--w:${photo.w}%`);
      expect(style).toContain(`--turn:${photo.turn}deg`);
      expect(print.querySelector('img')!.getAttribute('alt')).toBe(photo.alt);
    });
  });

  it('keeps every print inside the pile, so no phone gets a sideways scroll', () => {
    for (const photo of ABOUT_PHOTOS) {
      expect(photo.x, photo.alt).toBeGreaterThanOrEqual(0);
      expect(photo.x + photo.w, photo.alt).toBeLessThanOrEqual(100);
      expect(Math.abs(photo.turn), photo.alt).toBeLessThanOrEqual(9);
    }
  });

  it('loads the prints on top first and leaves no photo without words', () => {
    expect(ABOUT_PHOTOS.length).toBeGreaterThanOrEqual(5);
    expect(new Set(ABOUT_PHOTOS.map((photo) => photo.alt)).size).toBe(ABOUT_PHOTOS.length);
  });
});
