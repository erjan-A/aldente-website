import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(import.meta.dirname, '../..');

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

/**
 * Owner, 2026-11-30: the game Order Up stays at /play and /play/ru; the popup that announced it is gone
 * ("all the banners on the game"). Its days ended on 22 November.
 */
describe('the game and its retired popup', () => {
  it('keeps the game: its two pages and its files', () => {
    for (const path of ['src/pages/play.astro', 'src/pages/play/ru.astro', 'src/game/en.html', 'src/game/ru.html', 'public/play/game.en.js', 'public/play/game.ru.js']) {
      expect(existsSync(join(ROOT, path)), path).toBe(true);
    }
  });

  it('ships no popup: no component, data, logic, script or art for it', () => {
    for (const path of [
      'src/components/site/PromoPopup.astro',
      'src/data/promo.ts',
      'src/lib/promo.ts',
      'src/scripts/promo-popup.ts',
      'src/assets/images/game-banner.jpg',
    ]) {
      expect(existsSync(join(ROOT, path)), path).toBe(false);
    }
  });

  it('names the popup nowhere in the pages, the components, the data or the scripts', () => {
    const named = walk(join(ROOT, 'src'))
      .filter((path) => /\.(astro|ts)$/.test(path) && !path.endsWith('.test.ts'))
      .filter((path) => /PromoPopup|promo-popup|data\/promo|\bgameBanner|Game banner/.test(readFileSync(path, 'utf8')))
      .map((path) => relative(ROOT, path));
    expect(named).toEqual([]);
    expect(readFileSync(join(ROOT, 'tools/game/sync.mjs'), 'utf8')).not.toMatch(/PromoPopup|game-banner/);
  });
});
