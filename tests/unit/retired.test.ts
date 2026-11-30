import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(import.meta.dirname, '../..');
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8');

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

/** The game Order Up and the popup that announced it were removed on 2026-11-30 (owner: "not needed anymore"). */
describe('the retired game', () => {
  it('ships no game page, no game files and no popup', () => {
    for (const path of [
      'src/pages/play.astro',
      'src/pages/play',
      'src/game',
      'public/play',
      'tools/game',
      'src/components/site/PromoPopup.astro',
      'src/data/promo.ts',
      'src/lib/promo.ts',
      'src/scripts/promo-popup.ts',
      'src/assets/images/game-banner.jpg',
    ]) {
      expect(existsSync(join(ROOT, path)), path).toBe(false);
    }
  });

  it('is named nowhere in the pages, the components, the data or the scripts', () => {
    const named = walk(join(ROOT, 'src'))
      .filter((path) => /\.(astro|ts)$/.test(path) && !path.endsWith('.test.ts'))
      .filter((path) => /Order Up|Night Shift|PromoPopup|promo-popup|["'`(]\/play(["'`/?#)]|$)|\bgameBanner/.test(readFileSync(path, 'utf8')))
      .map((path) => relative(ROOT, path));
    expect(named).toEqual([]);
  });

  it('leaves its two addresses as redirects to the home page in the build', () => {
    const config = read('astro.config.mjs');
    expect(config).toMatch(/'\/play': '\/'/);
    expect(config).toMatch(/'\/play\/ru': '\/'/);
  });

  it('has no script, check or type setting left for it', () => {
    expect(read('package.json')).not.toMatch(/game:sync|tools\/game/);
    expect(read('tsconfig.json')).not.toContain('public/play');
    expect(read('deploy/smoke-test.sh')).not.toMatch(/game\.en\.js|splash-|Order Up/);
    expect(read('tools/make-artifact.py')).not.toMatch(/def game|game\.en\.js/);
  });
});
