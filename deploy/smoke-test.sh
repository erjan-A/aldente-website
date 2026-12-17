#!/usr/bin/env sh
# Checks a deployed copy of the site from the outside: pages, clean URLs, redirects, the 404 page, caching,
# compression and security headers. Needs only curl.
#
#   sh deploy/smoke-test.sh https://aldenteai.com      # production (also checks www and http redirects)
#   sh deploy/smoke-test.sh http://localhost:8080      # the Docker image, before it goes live
#
# Exits 1 if any check fails.

BASE="${1:-https://aldenteai.com}"
BASE="${BASE%/}"
FAILED=0

pass() { printf '  ok    %s\n' "$1"; }
fail() { printf '  FAIL  %s\n' "$1"; FAILED=1; }

# status <path> → HTTP status code (no redirects followed)
status() { curl -s -o /dev/null -w '%{http_code}' "$BASE$1"; }
# location <path> → the Location header of a redirect
location() { curl -s -o /dev/null -w '%{redirect_url}' "$BASE$1"; }
# header <path> <name> → that response header's value
header() { curl -s -D - -o /dev/null "$BASE$1" | tr -d '\r' | grep -i "^$2:" | head -n 1 | cut -d' ' -f2-; }

expect_status() {
  got=$(status "$1")
  if [ "$got" = "$2" ]; then pass "$1 → $2"; else fail "$1 → expected $2, got $got"; fi
}

expect_redirect() {
  got_status=$(status "$1")
  got_location=$(location "$1")
  case "$got_location" in
    *"$2") ok_location=1 ;;
    *) ok_location=0 ;;
  esac
  if [ "$got_status" = "301" ] && [ "$ok_location" = "1" ]; then pass "$1 → 301 $2"; else fail "$1 → expected 301 to $2, got $got_status $got_location"; fi
}

expect_header() {
  got=$(header "$1" "$2")
  case "$got" in
    *"$3"*) pass "$1 has $2: $3" ;;
    *) fail "$1 header $2: expected to contain '$3', got '$got'" ;;
  esac
}

echo "Pages ($BASE)"
for path in / /playbooks /order-verification /tab /pricing /security /company /demo /cookies /privacy /terms \
  /solutions/operations /solutions/hr /solutions/delivery /robots.txt /sitemap-index.xml /og.jpg /favicon.svg; do
  expect_status "$path" 200
done

echo "The game (Order Up)"
for path in /play /play/ru /play/game.en.js /play/game.ru.js /play/lang.js /play/track.js /play/fonts.css /play/cafe.mp3 /play/og.jpg \
  /play/splash-4x5.webp /play/splash-9x16.webp; do
  expect_status "$path" 200
done
expect_redirect /play/ /play
expect_redirect /play.html /play
if curl -s "$BASE/play/ru" | grep -q '<html lang="ru">'; then pass "/play/ru is the Russian game"; else fail "/play/ru is not the Russian game"; fi

echo "The game (DinesDay)"
for path in /dinesday /dinesday/ru /dinesday/game.js /dinesday/lang.js /dinesday/ru.js /dinesday/style.css /dinesday/tally.js /dinesday/og.jpg \
  /dinesday/allo-sharp-latin.woff2 /dinesday/allo-sharp-cyrillic.woff2 /dinesday/allo-round-cyrillic.woff2 \
  /dinesday/collision.mp4 /dinesday/snd/clash.mp3 /dinesday/art/logo-dine.png /media/dinesday-intro.mp4; do
  expect_status "$path" 200
done
expect_redirect /dinesday/ /dinesday
expect_redirect /dinesday.html /dinesday
if curl -s "$BASE/dinesday/ru" | grep -q '<html lang="ru"'; then pass "/dinesday/ru is the Russian game"; else fail "/dinesday/ru is not the Russian game"; fi

echo "One address per page"
expect_redirect /playbooks.html /playbooks
expect_redirect /playbooks/ /playbooks
expect_redirect /solutions/hr.html /solutions/hr
expect_redirect /index.html /
expect_redirect /about /company
expect_redirect /careers /company
expect_redirect /aldo /playbooks
expect_redirect /analytics /playbooks

echo "Clips"
for clip in film-stage tab verify dispute aldo-chat mcp-api mcp-api-tall; do
  expect_status "/media/$clip.mp4" 200
done
# Safari and iPhones play a video only from byte ranges: the host must answer "Range" with 206, uncompressed.
# Where it answers 200, the page falls back to its clip worker, which in-app browsers do not run, and Safari
# then gets each clip whole before it plays. The request is the one Safari makes: it asks for the file as it
# is ("identity"). A host that keeps its files gzipped (Firebase Hosting) unpacks the clip on the way and
# cannot cut a range out of it: see the README, "Video".
got=$(curl -s -o /dev/null -w '%{http_code}' -H 'Range: bytes=0-1' -H 'Accept-Encoding: identity' "$BASE/media/film-stage.mp4")
if [ "$got" = "206" ]; then pass "/media/film-stage.mp4 answers a byte range (206)"; else fail "/media/film-stage.mp4 must answer a byte range with 206 for Safari, got $got (serve .mp4 uncompressed, with Content-Length)"; fi
# A clip's address carries a version of its bytes, so the host tells browsers to keep it for a year.
expect_header /media/film-stage.mp4 Cache-Control immutable
versioned=$(curl -s "$BASE/" | grep -o '/media/film-stage\.mp4?v=[0-9a-f]*' | head -n 1)
if [ -n "$versioned" ]; then expect_status "$versioned" 200; else fail "the home page does not name the hero film with its version (/media/film-stage.mp4?v=...)"; fi
expect_status /clip-sw.js 200

echo "Missing pages"
expect_status /no-such-page 404
expect_status /solutions 404
if curl -s "$BASE/no-such-page" | grep -q 'Aldo looked everywhere'; then pass "404 shows the site's own page"; else fail "404 does not show the site's own page"; fi

echo "Security headers"
for path in / /demo /no-such-page; do
  expect_header "$path" Content-Security-Policy "frame-src https://calendly.com"
done
# The LinkedIn tag (loaded after consent) needs its host in the CSP: an old snippet would block it silently.
expect_header / Content-Security-Policy "snap.licdn.com"
# Apollo's tracker script host: an old header would block the tracker silently.
expect_header / Content-Security-Policy "assets.apollo.io"
# Clips played from memory.
expect_header / Content-Security-Policy "media-src 'self' blob:"
# The game's share card is a picture the page draws itself.
expect_header / Content-Security-Policy "img-src 'self' data: blob: https:"
# Cloudflare adds its page-load script to every page; without its host the browser logs an error on each one.
expect_header / Content-Security-Policy "static.cloudflareinsights.com"
expect_header / X-Content-Type-Options nosniff
expect_header / X-Frame-Options DENY
expect_header / Referrer-Policy strict-origin-when-cross-origin
expect_header / Permissions-Policy "camera=()"

echo "Caching and compression"
expect_header / Cache-Control no-cache
asset=$(curl -s "$BASE/" | grep -o '/_astro/[^"]*\.css' | head -n 1)
if [ -n "$asset" ]; then
  expect_header "$asset" Cache-Control immutable
  expect_header "$asset" Content-Security-Policy "default-src 'self'"
else
  fail "no /_astro/ stylesheet found on the home page"
fi
encoding=$(curl -s -H 'Accept-Encoding: gzip' -D - -o /dev/null "$BASE/" | tr -d '\r' | grep -i '^content-encoding:' | cut -d' ' -f2-)
case "$encoding" in
  gzip | br) pass "/ is compressed ($encoding)" ;;
  *) fail "/ is not compressed" ;;
esac

case "$BASE" in
  https://aldenteai.com)
    echo "Canonical host"
    got=$(curl -s -o /dev/null -w '%{http_code} %{redirect_url}' "https://www.aldenteai.com/playbooks")
    [ "$got" = "301 https://aldenteai.com/playbooks" ] && pass "www → bare domain" || fail "www → bare domain: got $got"
    got=$(curl -s -o /dev/null -w '%{http_code} %{redirect_url}' "http://aldenteai.com/playbooks")
    [ "$got" = "301 https://aldenteai.com/playbooks" ] && pass "http → https" || fail "http → https: got $got"
    ;;
esac

if [ "$FAILED" = "0" ]; then echo "All checks passed."; else echo "Some checks failed." && exit 1; fi
