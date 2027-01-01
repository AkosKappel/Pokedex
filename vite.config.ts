import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vitest/config';
import vue from '@vitejs/plugin-vue';
import { VitePWA } from 'vite-plugin-pwa';

const versionOf = (name: string) =>
  JSON.parse(readFileSync(new URL(`./node_modules/${name}/package.json`, import.meta.url), 'utf8')).version;

const MONTH = 60 * 60 * 24 * 30;

export default defineConfig({
  base: '/',
  define: {
    __VERSIONS__: JSON.stringify({
      vue: versionOf('vue'),
      router: versionOf('vue-router'),
      typescript: versionOf('typescript'),
      vite: versionOf('vite'),
    }),
  },
  plugins: [
    vue(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: false,
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg}'],
        // Prerendered pages and the large data chunks (moves, items, other languages) are cached when first used.
        globIgnores: [
          'pokemon/**',
          'moves/**',
          'abilities/**',
          'assets/{moves,abilities,items,de,fr,es,it,ja,ko,zh-Hans,zh-Hant}-*.js',
        ],
        navigateFallback: 'index.html',
        runtimeCaching: [
          {
            // Hashed build files never change.
            urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.includes('/assets/'),
            handler: 'CacheFirst',
            options: { cacheName: 'assets', expiration: { maxEntries: 60 } },
          },
          {
            // PokéAPI data, and the saved copy of it, change only with new games.
            urlPattern: ({ url, sameOrigin }) =>
              url.origin === 'https://pokeapi.co' || (sameOrigin && url.pathname.startsWith('/saved/')),
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'pokeapi', expiration: { maxEntries: 600, maxAgeSeconds: MONTH } },
          },
          {
            urlPattern: ({ url }) => ['https://wsrv.nl', 'https://cdn.jsdelivr.net'].includes(url.origin),
            handler: 'CacheFirst',
            options: {
              cacheName: 'images',
              expiration: { maxEntries: 800, maxAgeSeconds: MONTH },
              // Without CORS a failed image looks like a good one (status 0) and would be kept too.
              fetchOptions: { mode: 'cors', credentials: 'omit' },
              cacheableResponse: { statuses: [200] },
            },
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    include: ['src/**/*.test.ts'],
    // The favourites store reads localStorage and listens to window events.
    environment: 'jsdom',
  },
});
