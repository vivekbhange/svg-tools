import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://svg.vivekbhange.tech',
  trailingSlash: 'always',
  // Keep every script in its own file so the Content-Security-Policy needs no 'unsafe-inline' scripts.
  // SVGO is one large chunk (about 180 kB gzipped); it loads after the editor, so the size warning is expected.
  vite: { build: { assetsInlineLimit: 0, chunkSizeWarningLimit: 700 } },
});
