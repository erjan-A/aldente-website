import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The site's text font is a cut of Allo (tools/font/cut-allo.py): one small file, Sharp, with the weights and
 * the characters the site uses. The cut's manifest says what is in the file; this test holds the file, the
 * manifest and the site's text together. DESIGN.md, "Type", states the family's full range.
 */
const SRC = join(process.cwd(), 'src');
const FONTS = join(SRC, 'assets/fonts');

interface Cut {
  family: string;
  version: string;
  file: string;
  bytes: number;
  sha256: string;
  axes: { ROND: number; wght: [number, number]; opsz: [number, number] };
  features: string[];
  unicodeRange: string;
}

const cut = JSON.parse(readFileSync(join(FONTS, 'allo-sharp-latin.json'), 'utf8')) as Cut;

/** "U+0020-007E,U+2192" as a list of [first, last] code points. */
const ranges = cut.unicodeRange.split(',').map((part) => {
  const [first, last] = part.trim().replace('U+', '').split('-');
  return [parseInt(first!, 16), parseInt(last ?? first!, 16)] as const;
});
const inCut = (code: number) => ranges.some(([first, last]) => code >= first && code <= last);

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

describe('the site’s cut of Allo', () => {
  it('is the file its manifest describes', () => {
    const bytes = readFileSync(join(FONTS, cut.file));
    expect(cut.file).toBe('allo-sharp-latin.woff2');
    expect(bytes.length).toBe(cut.bytes);
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(cut.sha256);
  });

  it('is Sharp, with the weights the site uses and the full range of optical sizes', () => {
    expect(cut.family).toBe('Allo');
    // Roundness is fixed at 0 in this file. Weight runs from body (400) to the page title (800). The optical
    // size follows the type size on its own: Display forms for headings, Text forms for copy.
    expect(cut.axes).toEqual({ ROND: 0, wght: [400, 800], opsz: [9, 32] });
  });

  it('keeps tabular figures, which every time and count on the site asks for', () => {
    expect(cut.features).toEqual(expect.arrayContaining(['kern', 'liga', 'calt', 'tnum']));
  });

  it('stays under 110 KB', () => {
    expect(cut.bytes).toBeLessThan(110_000);
  });

  it('comes with its licence', () => {
    const licence = readFileSync(join(FONTS, 'Allo-OFL.txt'), 'utf8');
    expect(licence).toContain('SIL OPEN FONT LICENSE Version 1.1');
    expect(licence).toContain('Josh Puckett');
  });

  it('holds every character the site writes', () => {
    // The game (src/game) brings its own fonts. Everything else is set in Allo or falls back to a system
    // font, letter by letter, when the cut has no glyph: add the character to the cut instead.
    const missing = new Map<string, string>();
    for (const path of walk(SRC)) {
      const name = relative(SRC, path);
      if (name.startsWith('game/') || !/\.(astro|ts|css|md|json)$/.test(name)) continue;
      for (const char of readFileSync(path, 'utf8')) {
        const code = char.codePointAt(0)!;
        if (code > 0x7e && !inCut(code) && !missing.has(char)) missing.set(char, name);
      }
    }
    expect([...missing].map(([char, name]) => `U+${char.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')} ${char} in ${name}`)).toEqual([]);
  });
});
