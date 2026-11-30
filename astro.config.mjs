// @ts-check
import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://aldenteai.com',
  trailingSlash: 'never',
  build: { format: 'file', inlineStylesheets: 'auto' },
  // Aldo and Aldente Vision are one product now, Aldente Playbooks: their old pages lead to its page.
  // The game Order Up is retired (2026-11-30): its two addresses lead home.
  redirects: { '/aldo': '/playbooks', '/analytics': '/playbooks', '/play': '/', '/play/ru': '/' },
  integrations: [sitemap()],
});
