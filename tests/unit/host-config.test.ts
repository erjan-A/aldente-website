import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ANALYTICS, APOLLO, LINKEDIN } from '../../src/data/analytics';
import { SITE } from '../../src/data/site';
import { securityHeaders } from '../../deploy/headers';

// Server configuration in deploy/: nginx snippets shared by the host config and the Docker image.
const root = new URL('../../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), 'utf8');

const site = read('deploy/nginx/snippets/aldente-site.conf');
const host = read('deploy/nginx/aldenteai.com.conf');
const docker = read('deploy/nginx/docker.conf');
const dockerfile = read('Dockerfile');
const headers = securityHeaders();

describe('server configuration', () => {
  it('sends the security headers the site needs, from one file', () => {
    // Strict-Transport-Security is optional: it is added here once HTTPS works (see aldenteai.com.conf).
    expect(
      Object.keys(headers)
        .filter((name) => name !== 'Strict-Transport-Security')
        .sort(),
    ).toEqual(['Content-Security-Policy', 'Permissions-Policy', 'Referrer-Policy', 'X-Content-Type-Options', 'X-Frame-Options'].sort());
    expect(headers['X-Content-Type-Options']).toBe('nosniff');
    expect(headers['X-Frame-Options']).toBe('DENY');
  });

  it('lets the CSP run scripts from Umami, LinkedIn, Apollo and Cloudflare only, frame Calendly only, and send requests and images to any https host', () => {
    const csp = Object.fromEntries(
      headers['Content-Security-Policy']!.split(';').map((d) => {
        const [name, ...values] = d.trim().split(/\s+/);
        return [name, values];
      }),
    );
    const umamiScript = new URL(ANALYTICS.script).origin;
    const calendly = new URL(SITE.calendly).origin;
    expect(csp['default-src']).toEqual(["'self'"]);
    // Cloudflare, which serves the domain, adds its own page-load measuring script to every page.
    expect(csp['script-src']).toEqual(["'self'", umamiScript, new URL(LINKEDIN.script).origin, new URL(APOLLO.script).origin, 'https://static.cloudflareinsights.com']);
    // When Apollo turns person-level tracking on, its tracker asks for LiveIntent's identity script, which sets cookies and
    // matches the visitor to an email hash. The policies describe neither, so that host stays off the list: the browser
    // refuses the script.
    expect(headers['Content-Security-Policy']).not.toContain('liadm.com');
    // RB2B's script left the site on 2026-12-01 (owner's decision), and its host left the list with it.
    expect(headers['Content-Security-Policy']).not.toContain('cloudfront.net');
    expect(csp['connect-src']).toEqual(["'self'", 'https:']);
    // blob: is a picture the page itself has just drawn: the game's share card (/play).
    expect(csp['img-src']).toEqual(["'self'", 'data:', 'blob:', 'https:']);
    expect(csp['frame-src']).toEqual([calendly]);
    expect(csp['frame-ancestors']).toEqual(["'none'"]);
    // A clip that failed to load is tried again from memory (clip-rescue.ts).
    expect(csp['media-src']).toEqual(["'self'", 'blob:']);
    expect(csp['object-src']).toEqual(["'none'"]);
  });

  it('re-sends the headers in every location that sets its own (nginx drops inherited add_header there)', () => {
    const blocks = [...site.matchAll(/location[^{]*\{([^}]*)\}/g)].map((m) => m[1]!);
    for (const block of blocks.filter((b) => b.includes('add_header'))) {
      expect(block).toContain('include snippets/aldente-headers.conf;');
    }
  });

  it('serves clean URLs the way Astro builds them (name.html, no trailing slash)', () => {
    expect(site).toContain('try_files $uri $uri.html $uri/ =404;');
    expect(site).toContain('rewrite ^/(.+)/$ /$1 permanent;');
    // Redirects test the requested address, so nginx's internal index.html lookup for / can't loop.
    expect(site).toMatch(/if \(\$request_uri ~ "\^\/index\\\.html/);
    expect(site).not.toMatch(/location = \/index\.html/);
    expect(site).toContain('error_page 404 /404.html;');
    // A folder of the build (/solutions, /media) has no page of its own: the 404 page, not nginx's bare 403.
    expect(site).toContain('error_page 403 =404 /404.html;');
  });

  it('redirects the old addresses to the company page', () => {
    expect(site).toMatch(/location = \/about \{\s*return 301 \/company;/);
    expect(site).toMatch(/location = \/careers \{\s*return 301 \/company;/);
  });

  it('redirects the retired Aldo and Aldente Vision pages to the Aldo page (/playbooks)', () => {
    // The old addresses keep their campaign tags.
    expect(site).toMatch(/location = \/aldo \{\s*return 301 \/playbooks\$is_args\$args;/);
    expect(site).toMatch(/location = \/analytics \{\s*return 301 \/playbooks\$is_args\$args;/);
  });

  it('caches the hashed build assets and the clips for a year and revalidates pages', () => {
    expect(site).toMatch(/location \/_astro\/ \{[^}]*max-age=31536000, immutable/);
    // A clip's address carries a version of its bytes (src/lib/media.ts), so it can be kept as long.
    expect(site).toMatch(/location \/media\/ \{[^}]*max-age=31536000, immutable/);
    expect(site).toMatch(/location \/ \{[^}]*Cache-Control "no-cache"/);
  });

  it('sends www and plain HTTP to https://aldenteai.com, the site’s canonical address', () => {
    expect(SITE.url).toBe('https://aldenteai.com');
    expect(host.match(/return 301 https:\/\/aldenteai\.com\$request_uri;/g)).toHaveLength(2);
    expect(host).toContain('server_name www.aldenteai.com;');
    expect(host).toContain('include snippets/aldente-site.conf;');
  });

  it('carries the same rules for Firebase Hosting, where aldenteai.com runs: a deploy brings them along', () => {
    const firebase = JSON.parse(read('firebase.json')).hosting as {
      public: string;
      cleanUrls: boolean;
      trailingSlash: boolean;
      redirects: Array<{ source: string; destination: string; type: number }>;
      headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
    };
    const sent = (source: string) => Object.fromEntries(firebase.headers.find((rule) => rule.source === source)!.headers.map((h) => [h.key, h.value]));
    expect(firebase.public).toBe('dist');
    // name.html is served as /name, and /name/ goes to /name.
    expect(firebase.cleanUrls).toBe(true);
    expect(firebase.trailingSlash).toBe(false);
    // Every header of the nginx snippet, word for word: one policy, whatever the host.
    expect(sent('**')).toEqual(headers);
    expect(sent('/_astro/**')).toEqual({ 'Cache-Control': 'public, max-age=31536000, immutable' });
    expect(sent('/media/**')).toEqual({ 'Cache-Control': 'public, max-age=31536000, immutable' });
    // All else is revalidated. No address gets two Cache-Control rules.
    expect(sent('!/@(_astro|media)/**')).toEqual({ 'Cache-Control': 'no-cache' });
    expect(firebase.headers.filter((rule) => rule.headers.some((h) => h.key === 'Cache-Control')).map((rule) => rule.source)).toEqual(['!/@(_astro|media)/**', '/_astro/**', '/media/**']);
    expect(firebase.redirects).toEqual([
      { source: '/about', destination: '/company', type: 301 },
      { source: '/careers', destination: '/company', type: 301 },
      { source: '/aldo', destination: '/playbooks', type: 301 },
      { source: '/analytics', destination: '/playbooks', type: 301 },
    ]);
  });

  it('builds the Docker image from the same rules', () => {
    expect(docker).toContain('include snippets/aldente-site.conf;');
    expect(dockerfile).toContain('COPY deploy/nginx/snippets/ /etc/nginx/snippets/');
    expect(dockerfile).toContain('RUN npm ci');
  });
});
