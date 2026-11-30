// @ts-check
import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://aldenteai.com',
  trailingSlash: 'never',
  build: { format: 'file', inlineStylesheets: 'auto' },
  // The old Aldo and Aldente Vision pages lead to the Aldo page, /playbooks.
  // The game Order Up is retired (2026-11-30): its two addresses lead home.
  redirects: { '/aldo': '/playbooks', '/analytics': '/playbooks', '/play': '/', '/play/ru': '/' },
  integrations: [sitemap()],
});
