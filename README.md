# aldenteai.com

The Aldente AI website. A static [Astro](https://astro.build) build: plain HTML, CSS, JS and images in `dist/`. No database, no server code, no secrets.

## Build

Node 22.12+ (`.nvmrc`).

```sh
npm ci
npm run verify   # optional: type check, tests, build, browser tests (first run: npx playwright install chromium webkit; the game and the popup also run in the Safari engine)
npm run build    # → dist/
```

## Deploy with Firebase Hosting

This is how aldenteai.com runs (Firebase Hosting behind Cloudflare).

```sh
npm ci && npm run build
firebase deploy --only hosting
```

`firebase.json` carries the security headers, the redirects, clean URLs and caching, so a deploy brings them along and nothing is set by hand. It holds the same rules as `deploy/nginx`; a test keeps the two equal. Change a header in `deploy/nginx/snippets/aldente-headers.conf` and in `firebase.json` together.

## Deploy with nginx

nginx 1.25.1+ (for older versions, see the top of `deploy/nginx/aldenteai.com.conf`).

1. Upload the build: `rsync -a --delete dist/ server:/var/www/aldenteai.com/dist/`
2. On the server, from a copy of this repo:

   ```sh
   sudo cp deploy/nginx/snippets/aldente-*.conf /etc/nginx/snippets/
   sudo cp deploy/nginx/aldenteai.com.conf /etc/nginx/sites-available/aldenteai.com
   sudo ln -s /etc/nginx/sites-available/aldenteai.com /etc/nginx/sites-enabled/aldenteai.com
   sudo mkdir -p /var/www/letsencrypt
   ```

3. HTTPS: on first setup there is no certificate yet, so comment out the two `listen 443` server blocks, then:

   ```sh
   sudo nginx -t && sudo systemctl reload nginx
   sudo certbot certonly --webroot -w /var/www/letsencrypt -d aldenteai.com -d www.aldenteai.com
   ```

   Restore the two blocks and run `sudo nginx -t && sudo systemctl reload nginx` again. Using another CA? Change the `ssl_certificate` lines.

## Or deploy with Docker

```sh
docker build -t aldente-website .
docker run -d --name aldente-website -p 8080:80 --restart unless-stopped aldente-website
```

The container serves plain HTTP on port 8080 with the same nginx rules. Put it behind the server's HTTPS proxy, and redirect `www` and `http://` to `https://aldenteai.com` there.

## The game (Order Up: Night Shift)

The site ships the game: `/play` in English, `/play/ru` in Russian. A deploy of the site is all it needs.

- A browser that asks for Russian before English is sent from `/play` to `/play/ru` (`public/play/lang.js`). `/play?lang=en` keeps English, `/play?lang=ru` asks for Russian.
- The game's source is its own repo, `erjan-A/order-up-night-shift`. After a change there, build it (`./build.sh`) and bring it in:

  ```sh
  npm run game:sync -- ../order-up-night-shift/play
  npm run verify
  ```

  `tools/game/sync.mjs` rewrites the two pages for this site's Content-Security-Policy (scripts in files, fonts served from `/play/fonts`) and copies the art and the sound. Do not copy the game repo's `play/` folder to the server by hand: its pages use inline scripts, which the policy refuses.
- Game visits and events count in the site's Umami site (`public/play/track.js`), on the production hosts only.
- A second game, DinesDay, is at `/dinesday` in English and `/dinesday/ru` in Russian: the Premiere Arcade (four games; source `08_BUILD/premiere-arcade/dist`). It comes from its own folder of static files:

  ```bash
  npm run dinesday:sync -- <the game's dist/ folder>
  ```

  `tools/game/sync-dinesday.mjs` empties `public/dinesday/` (but for `og.jpg`, the picture of a shared link, made from `08_BUILD/premiere-arcade/tools/og/og.html`), copies the files there, writes the two pages to `src/game/dinesday.html` and `src/game/dinesday.ru.html` and gives each `<base href="/dinesday/">`, so every address starts at `/dinesday/`. The Russian text is the game's `ru.js`; the tool writes it into the Russian page. A browser that asks for Russian before English is sent from `/dinesday` to `/dinesday/ru` (`public/dinesday/lang.js`, the same rules as Order Up: `?lang=en` and `?lang=ru` choose and are remembered). The Russian letters are two cuts of Allo (`allo-sharp-cyrillic.woff2`, `allo-round-cyrillic.woff2`), asked for only on the Russian page. Its visits and events count in the same Umami site (`public/dinesday/tally.js`, events named "Arcade ...").
- The entry popup (`EntryPopup`, `src/data/popup.ts`) announces a game for a few days and starts and stops by the visitor's clock (now: Wednesday 16 December 08:00 to Monday 21 December 08:00, Almaty time). Its clip `public/media/dinesday-intro.mp4` and still `src/assets/images/dinesday-intro.jpg` are cut from the game's intro film (4:5, silent). Set `POPUP` to `null` when it is over.

## Check

```sh
sh deploy/smoke-test.sh https://aldenteai.com   # or http://localhost:8080 for the container
```

It checks every page, redirect, the 404, security headers, caching and compression, and exits non-zero on any failure. Then open `/demo` and confirm the Calendly calendar loads.

## Good to know

- **Video:** Safari and iPhones play a video only from byte ranges. The host must answer a `Range` request for `/media/*.mp4` with `206`, uncompressed and with `Content-Length` (nginx does this by default; a CDN that compresses `.mp4` does not). The smoke test checks it. Where a host answers `200`, the page turns on `public/clip-sw.js`, which serves the ranges itself; keep that file at the site root. The clips then play, but Safari gets each clip whole before it starts (the hero film is about 3 MB).
- **Video on Firebase Hosting (seen on aldenteai.com, 2026-12-01):** Firebase keeps every file it is given gzipped. To a browser that takes gzip it sends the clip gzipped; to Safari, which asks for a video as it is (`Accept-Encoding: identity`), it unpacks the clip on the way: the answer is `200` with a weak `ETag`, no `Content-Length` and no ranges. No line in `firebase.json` changes this. To get real ranges, serve `/media/` from a host that keeps the files as they are: this repo's nginx or Docker setup, Cloudflare Pages, or a storage bucket (Cloudflare R2, Google Cloud Storage) behind the same `/media/` path. Check with `curl -sI -H 'Range: bytes=0-1' -H 'Accept-Encoding: identity' https://aldenteai.com/media/film-stage.mp4`: the first line must say `206`.
- **Clips:** `public/media` holds the clips the pages play and no other (`src/lib/media.ts`, with a test). A page names a clip with a version of its bytes (`/media/tab.mp4?v=1a2b3c4d`), so a changed clip has a new address, and the host tells browsers to keep `/media/` for a year, like `/_astro/`.
- **DNS:** A/AAAA records for `aldenteai.com` and `www.aldenteai.com` point to the server.
- **Updates:** rebuild and upload `dist/` again (or rebuild the image). If a file in `deploy/nginx/` changed in the release (new redirects, a new host in the CSP), copy the snippets again and reload nginx, as in the first install; then run the smoke test. Pages revalidate on every visit; hashed files in `/_astro/` and the clips in `/media/` are cached for a year.
- **Security headers** live in `deploy/nginx/snippets/aldente-headers.conf`. The CSP allows scripts from Umami, LinkedIn, Apollo and Cloudflare, frames from Calendly, requests and images to any https host, and pictures a page draws itself (the game's share card); after changing it, run `npm run verify`.
- **Booking:** “Book a live demo” opens `/demo`, where Calendly's calendar is on the page. The sticky button in the corner of every other page opens the same calendar in a panel (`src/components/site/BookDemo.astro`); Calendly is asked for nothing until a visitor opens it. The Calendly link is `SITE.calendly` in `src/data/site.ts`. In Umami a click on the sticky button is a “CTA click” with section “sticky button”.
- **Integrations:** the home page's logos of POS, delivery, HR, inventory and chat systems are listed in `src/data/integrations.ts`, their files in `src/assets/integrations/`. To add or drop a system, edit the list and the same list in `tests/unit/components.test.ts`. A logo is the vendor's own SVG, saved as published. The field is drawn for eighteen logos (three rows of six); keep the count a multiple of six.
- **HSTS** is off. Turn it on once HTTPS works for both hostnames (instructions in `aldenteai.com.conf`).
