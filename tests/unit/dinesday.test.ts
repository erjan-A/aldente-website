import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ANALYTICS } from '../../src/data/analytics';
import { SITE } from '../../src/data/site';

// DinesDay at /dinesday: since 2026-12-15 the Premiere Arcade (four games). The page is the game's own
// document, brought in from the game's folder by tools/game/sync-dinesday.mjs; these tests hold what the
// site needs from it.
const root = new URL('../../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), 'utf8');
const has = (path: string) => existsSync(new URL(path, root));

const html = read('src/game/dinesday.html');
const files = readdirSync(new URL('public/dinesday', root));
const scripts = files.filter((name) => name.endsWith('.js'));
const sheets = files.filter((name) => name.endsWith('.css'));
const code = scripts.map((name) => read(`public/dinesday/${name}`)).join('\n');
const URL_ = `${SITE.url}/dinesday`;

describe('DinesDay on the site', () => {
  it('is a whole document, served as it is', () => {
    expect(html.startsWith('<!doctype html>')).toBe(true);
    expect(html).toMatch(/<html lang="en"/);
    expect(html).toContain('<title>DinesDay by Aldente AI</title>');
    expect(read('src/pages/dinesday.astro')).toContain("'../game/dinesday.html?raw'");
  });

  it('runs only scripts kept in files under /dinesday: the policy refuses any written into a page', () => {
    const inPage = [...html.matchAll(/<script\b([^>]*)>/g)].map((m) => m[1]!.match(/\ssrc="([^"]+)"/)?.[1] ?? 'inline');
    expect(inPage.sort()).toEqual(['audio.js', 'game.js', 'premiere.js', 'rush.js', 'service.js', 'tally.js']);
    expect(scripts.sort()).toEqual(inPage);
    // No handler written into a tag either, in the page or in the markup the scripts write.
    expect(html).not.toMatch(/<[^>]+\son[a-z]+\s*=/i);
    expect(code).not.toMatch(/<[a-z][^>'"`]*\son[a-z]+\s*=/i);
    // And no code made from text.
    expect(code).not.toMatch(/\beval\s*\(|new Function\b|document\.write/);
  });

  it('asks for every file from /dinesday: one base for the page and its scripts', () => {
    // The site serves the page without a trailing slash, so a relative address would be asked for at the root.
    const head = html.slice(0, html.indexOf('</head>'));
    expect(head.match(/<base\b[^>]*>/g)).toEqual(['<base href="/dinesday/">']);
    // The base stands before every address of the page.
    expect(head.indexOf('<base')).toBeLessThan(head.search(/\b(?:src|href)="(?!\/dinesday\/")/));
    const inPage = [...html.matchAll(/\b(?:src|href)="([^"#][^"]*)"/g)].map((m) => m[1]!);
    const relative = inPage.filter((address) => !/^(\/|https:)/.test(address));
    expect(relative.length).toBeGreaterThan(12);
    for (const address of relative) expect(has(`public/dinesday/${address}`), address).toBe(true);
    for (const address of inPage.filter((a) => /^(\/|https:)/.test(a))) expect(address, address).toMatch(/^(\/dinesday\/$|\/favicon\.svg$|https:\/\/aldenteai\.com\/dinesday)/);
    // Every picture, sound, film and font a script or a style sheet names is in the folder.
    const named = new Set<string>();
    for (const name of [...scripts, ...sheets]) {
      for (const m of read(`public/dinesday/${name}`).matchAll(/(?<![\w/.:-])((?:art|snd)\/)?([\w-]+(?:\.[\w-]+)*\.(?:webp|png|jpg|svg|mp3|mp4|woff2|ttf))(?![\w/])/g)) named.add((m[1] ?? '') + m[2]);
    }
    expect(named.size).toBeGreaterThan(10);
    for (const address of named) expect(has(`public/dinesday/${address}`), address).toBe(true);
  });

  it('loads nothing from another site but the visit counter', () => {
    const outside = [...html.matchAll(/<(?:script|link|img|source|video|audio)[^>]+(?:src|href)="(https?:\/\/[^"]+)"/g)].map((m) => m[1]!).filter((href) => !href.startsWith(SITE.url));
    expect(outside).toEqual([]);
    for (const name of sheets) expect(read(`public/dinesday/${name}`), name).not.toMatch(/url\(\s*['"]?(?:https?:)?\/\//);
    // Addresses in the scripts: the counter, the site itself and the two places a score is shared to.
    const sites = [...code.matchAll(/https?:\/\/[\w.-]+/g)].map((m) => m[0]);
    expect([...new Set(sites)].sort()).toEqual(['https://aldenteai.com', 'https://cloud.umami.is', 'https://gateway.umami.is', 'https://www.linkedin.com', 'https://x.com']);
  });

  it('names its own address and the site’s icon, so a shared link leads back to the game', () => {
    expect(html).toContain(`<link rel="canonical" href="${URL_}">`);
    expect(html).toContain('<link rel="icon" href="/favicon.svg" type="image/svg+xml">');
    expect(html).toContain(`<meta property="og:url" content="${URL_}">`);
    expect(html).toContain(`<meta property="og:image" content="${URL_}/og.jpg">`);
    expect(has('public/dinesday/og.jpg')).toBe(true);
    // The game's share links read the canonical address.
    expect(code).toContain('link[rel="canonical"]');
  });

  it('names no preview host: every address a player sees or shares is aldenteai.com', () => {
    expect(html).not.toMatch(/claude|chatgpt/i);
    expect(code).not.toMatch(/claude\.ai|chatgpt/i);
  });

  it('opens every new tab without a handle on the game’s window', () => {
    const blanks = [...code.matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)].map((m) => m[0]);
    expect(blanks.length).toBeGreaterThan(0);
    for (const tag of blanks) expect(tag, tag).toMatch(/rel="[^"]*noopener/);
  });

  it('counts visits and events in the site’s own Umami, on the production hosts only', () => {
    const tally = read('public/dinesday/tally.js');
    expect(tally).toContain(`'${ANALYTICS.script}'`);
    expect(tally).toContain(`'${ANALYTICS.websiteId}'`);
    expect(tally).toContain(`'${ANALYTICS.endpoint}'`);
    for (const host of ANALYTICS.hosts) expect(tally).toContain(`'${host}'`);
    expect(tally).toMatch(/HOSTS\.indexOf\(location\.hostname\)/);
  });

  it('holds only this game: no file of the game that stood here before', () => {
    for (const name of ['game.css', 'track.js', 'fonts']) expect(has(`public/dinesday/${name}`), name).toBe(false);
  });

  it('ships no working notes of the game, and no retired game', () => {
    for (const name of ['snd/CREDITS.txt', 'snd/NOTE-storm.txt']) expect(has(`public/dinesday/${name}`), name).toBe(false);
    expect(code).not.toMatch(/toss/i);
    // One visit is one page view: the address changes with the side and the game.
    expect(read('public/dinesday/tally.js')).toContain("'data-exclude-search', 'true'");
  });
});
