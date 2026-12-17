#!/usr/bin/env node
/**
 * Brings the game DinesDay into the site, so one deploy of the site ships the game too. It lives at /dinesday.
 * The game is DinesDay: Premiere Arcade (four games).
 *
 *   npm run dinesday:sync -- <the game's folder of static files, dist/>
 *
 * The game runs from one folder with relative addresses (index.html, its scripts and style sheets, art/, snd/,
 * the film, the fonts). The site serves a page without a trailing slash, so "art/x.webp" on /dinesday would be
 * asked for at the root. This script, and only this script, fits the game to the site:
 *
 * - public/dinesday/ is emptied (but for og.jpg) and every file of the game but the page goes there;
 * - the page gains <base href="/dinesday/">, so each relative address of the page and of its scripts starts
 *   at /dinesday/ (the style sheets need nothing: their addresses are relative to the file itself);
 * - the head gains the favicon, the canonical address (the game's share links read it) and the link-preview
 *   tags. The game counts its own visits and events (tally.js, on the production hosts only);
 * - the game speaks English and Russian, so two pages are written: /dinesday in English and /dinesday/ru with
 *   the Russian text of the game's ru.js already in it. Each <html> tag names both addresses (data-en,
 *   data-ru); the game's lang.js reads them and sends a browser that asks for Russian to the Russian page.
 *
 * The pages land in src/game/dinesday.html and src/game/dinesday.ru.html (src/pages/dinesday.astro and
 * src/pages/dinesday/ru.astro serve them as they are). The link-preview
 * picture public/dinesday/og.jpg is kept by hand. Everything written here is committed; the build needs no
 * game folder. Run it again after every change to the game. It fails loudly when the game changes shape.
 */
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';

const SITE = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const ORIGIN = 'https://aldenteai.com';
const BASE = '/dinesday';
/** The two pages: the address after BASE, the words of the head, and the name of the written file. */
const EDITIONS = [
  {
    lang: 'en',
    path: '',
    locale: 'en_US',
    title: 'DinesDay by Aldente AI',
    description: 'Spice or Doom? Pick a side and play four kitchen games. Free, in your phone browser.',
    file: 'src/game/dinesday.html',
  },
  {
    lang: 'ru',
    path: '/ru',
    locale: 'ru_RU',
    title: 'DinesDay от Aldente AI',
    description: 'Спайс или Дум? Выбери сторону и сыграй в четыре кухонные игры. Бесплатно, в браузере телефона.',
    file: 'src/game/dinesday.ru.html',
  },
];
/** Kept by hand in public/dinesday: the sync never removes or writes them. */
const KEPT = ['og.jpg'];
/** A file a page, a script or a style sheet can name. */
const ASSET = /(?<![\w/.:-])((?:art|snd)\/)?([\w-]+(?:\.[\w-]+)*\.(?:webp|png|jpg|svg|mp3|mp4|woff2|ttf|css|js))(?![\w/])/g;

const from = process.argv[2];
if (!from || !existsSync(join(from, 'index.html')) || !existsSync(join(from, 'game.js'))) {
  console.error("usage: npm run dinesday:sync -- <the game's folder of static files, dist/>");
  process.exit(1);
}
const out = { files: join(SITE, 'public/dinesday') };

function fail(message) {
  console.error(`dinesday:sync: ${message}`);
  process.exit(1);
}

/* ---------- the files ---------- */

mkdirSync(out.files, { recursive: true });
for (const name of readdirSync(out.files)) if (!KEPT.includes(name)) rmSync(join(out.files, name), { recursive: true });
cpSync(from, out.files, {
  recursive: true,
  // Not the page (it goes to src/game), not dotfiles, and not the game's working notes (CREDITS.txt, NOTE-*.txt):
  // they name internal folders. Licence files travel with the fonts and sounds they cover.
  filter: (source) => !['index.html', ...KEPT].includes(relative(from, source)) && !/(^|\/)\.[^/]+$/.test(source) && !/(^|\/)(?:CREDITS|NOTE-[^/]*)\.txt$/.test(source),
});

/* ---------- the page ---------- */

let html = readFileSync(join(from, 'index.html'), 'utf8');
if (/<script\b(?![^>]*\ssrc=)/i.test(html)) fail('the page holds a script written into it: the site refuses those (Content-Security-Policy)');
if (/<[^>]+\son[a-z]+\s*=/i.test(html)) fail('the page holds a handler written into a tag: the site refuses those');
if (/<base\b/i.test(html)) fail('the page already has a <base>');
const relativeAddresses = [...html.matchAll(/\b(?:src|href)="(?!#|\/|[a-z][a-z0-9+.-]*:)([^"]+)"/g)].map((m) => m[1]);
if (relativeAddresses.length < 12) fail(`expected at least 12 relative addresses in the page, found ${relativeAddresses.length}`);
/* A note for the search of the page's first host; the site has no use for it. */
html = html.replace(/<meta name="claude:search"[^>]*>\n?/, '');
if (!/<title>[^<]*<\/title>/.test(html)) fail('the page has no title');
/* The base comes before every address of the page, the language script among them. */
if ((html.match(/<meta charset="utf-8">/g) ?? []).length !== 1) fail('expected one <meta charset="utf-8"> in the page');
html = html.replace('<meta charset="utf-8">', `<meta charset="utf-8">\n<base href="${BASE}/">`);
if ((html.match(/<html lang="en">/g) ?? []).length !== 1) fail('expected one <html lang="en"> in the page');
if (html.match(/<script\b[^>]*>/)?.[0] !== '<script src="lang.js">') fail('the first script of the page is not lang.js: the language must be settled before anything is drawn');
if ((html.match(/<\/head>/g) ?? []).length !== 1) fail('expected one </head> in the page');

/* The Russian text: English text to Russian text. The file is data only, and is read as such. */
const holder = {};
runInNewContext(readFileSync(join(from, 'ru.js'), 'utf8'), { window: holder });
const RU = holder.RU ?? fail('ru.js gives no window.RU');
const MARKED = /<(\w+)([^>]*\sdata-t(?=[\s>])[^>]*)>([\s\S]*?)<\/\1>/g;
const marked = [...html.matchAll(MARKED)].map((m) => m[3]);
if (marked.length < 15) fail(`expected at least 15 texts marked data-t in the page, found ${marked.length}`);
for (const text of marked) if (typeof RU[text] !== 'string') fail(`ru.js has no Russian for the page's text "${text}"`);
const inRussian = (page) =>
  page
    .replace(MARKED, (all, tag, attributes, text) => `<${tag}${attributes}>${RU[text]}</${tag}>`)
    .replace(/\saria-label="([^"]*)"/g, (all, label) => {
      const to = typeof RU[label] === 'string' ? RU[label] : label;
      if (/["<>&]/.test(to)) fail(`the Russian of the label "${label}" would break its tag`);
      return ` aria-label="${to}"`;
    });

const address = (edition) => `${ORIGIN}${BASE}${edition.path}`;
const pages = Object.fromEntries(EDITIONS.map((edition) => [edition.lang, `${BASE}${edition.path}`]));
for (const edition of EDITIONS) {
  const head = [
    `<meta name="description" content="${edition.description}">`,
    `<link rel="canonical" href="${address(edition)}">`,
    ...EDITIONS.map((other) => `<link rel="alternate" hreflang="${other.lang}" href="${address(other)}">`),
    `<link rel="alternate" hreflang="x-default" href="${address(EDITIONS[0])}">`,
    '<link rel="icon" href="/favicon.svg" type="image/svg+xml">',
    '<meta property="og:site_name" content="Aldente AI">',
    `<meta property="og:locale" content="${edition.locale}">`,
    ...EDITIONS.filter((other) => other !== edition).map((other) => `<meta property="og:locale:alternate" content="${other.locale}">`),
    '<meta property="og:type" content="website">',
    `<meta property="og:url" content="${address(edition)}">`,
    `<meta property="og:title" content="${edition.title}">`,
    `<meta property="og:description" content="${edition.description}">`,
    `<meta property="og:image" content="${ORIGIN}${BASE}/og.jpg">`,
    '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">',
    '<meta name="twitter:card" content="summary_large_image">',
  ].join('\n');
  const page = (edition.lang === 'ru' ? inRussian(html) : html)
    .replace('<html lang="en">', `<html lang="${edition.lang}" data-en="${pages.en}" data-ru="${pages.ru}">`)
    .replace(/<title>[^<]*<\/title>/, `<title>${edition.title}</title>`)
    .replace('</head>', `${head}\n</head>`);
  mkdirSync(dirname(join(SITE, edition.file)), { recursive: true });
  writeFileSync(join(SITE, edition.file), page);
}

/* ---------- every file the page, a script or a style sheet names is there ---------- */

const named = new Set(relativeAddresses);
for (const name of readdirSync(out.files).filter((file) => /\.(?:js|css)$/.test(file))) {
  for (const m of readFileSync(join(out.files, name), 'utf8').matchAll(ASSET)) named.add((m[1] ?? '') + m[2]);
}
const missing = [...named].filter((address) => !existsSync(join(out.files, address)));
if (missing.length) fail(`named but not in the game's folder: ${missing.join(', ')}`);
for (const name of KEPT) if (!existsSync(join(out.files, name))) fail(`public/dinesday/${name} is gone; it is kept by hand`);

let count = 0;
let bytes = 0;
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const stat = statSync(path);
    if (stat.isDirectory()) walk(path);
    else {
      count += 1;
      bytes += stat.size;
    }
  }
};
walk(out.files);
console.log(`dinesday:sync: ${EDITIONS.length} pages (${marked.length} texts in Russian), ${relativeAddresses.length} addresses in the page, ${named.size} named files checked; public/dinesday holds ${count} files, ${(bytes / 1e6).toFixed(2)} MB`);
