import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The three customer figures have one public form each (owner, 2026-12-02): "8%+" more orders in the peak
 * hour, "~87%" fewer wrong orders, "1–2+ hours" a day. This reads the site's copy and fails on an older form.
 */
const ROOT = join(__dirname, '../..');

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

// Copy only: a stylesheet's "8%" is a keyframe or a width, never a figure.
const copy = (file: string) => readFileSync(file, 'utf8').replace(/<style[\s\S]*?<\/style>/g, '');

const OLD: [string, RegExp][] = [
  ['87% without "~"', /(^|[^~\d–.:])87%/m],
  ['8% without "+"', /(^|[^\d–.~:])8%(?!\+)/m],
  ['hours without "+"', /1–2 (hours|час)/],
];

describe('The three customer figures', () => {
  const pages = walk(join(ROOT, 'src')).filter((file) => /\.(astro|ts)$/.test(file) && !/\.test\.ts$/.test(file));
  const game = ['public/play/game.en.js', 'public/play/game.ru.js'].map((file) => join(ROOT, file));

  it('read "8%+", "~87%" and "1–2+ hours" on every page and in every list', () => {
    const hits = pages.flatMap((file) => {
      const text = copy(file);
      return OLD.filter(([, pattern]) => pattern.test(text)).map(([name]) => `${relative(ROOT, file)}: ${name}`);
    });
    expect(hits).toEqual([]);
  });

  it('read the same on the game’s last page, in English and in Russian', () => {
    const [en, ru] = game.map((file) => readFileSync(file, 'utf8'));
    // Booleans, so a failure does not print the whole game.
    expect(en!.includes('<b>1–2+ hours a day</b>'), 'hours, English').toBe(true);
    expect(en!.includes('8%+ more orders in the peak hour'), 'peak hour, English').toBe(true);
    expect(ru!.includes('<b>1–2+ часа в день</b>'), 'hours, Russian').toBe(true);
    expect(ru!.includes('на 8%+ больше заказов в час пик'), 'peak hour, Russian').toBe(true);
  });
});
