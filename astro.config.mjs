// @ts-check
import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://aldenteai.com',
  trailingSlash: 'never',
  build: { format: 'file', inlineStylesheets: 'auto' },
  // The old Aldo and Aldente Vision pages lead to the Aldo page, /playbooks.
  redirects: { '/aldo': '/playbooks', '/analytics': '/playbooks' },
  integrations: [sitemap()],
});
