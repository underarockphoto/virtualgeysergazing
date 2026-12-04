import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Standalone YGH Tools. `base: './'` lets the built site run from any folder or subpath;
// set it to '/' if you host it at the root of its own domain and prefer absolute asset paths.
export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 1500 },   // seisplotjs is large; one bundle is fine here
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.png', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'YGH Tools',
        short_name: 'YGH',
        description: 'Live and archived infrasound and seismic data from the YGH array and nearby stations in Yellowstone’s geyser basins.',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#000000',
        theme_color: '#000000',
        icons: [
          { src: 'icons/ygh-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/ygh-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/ygh-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // cache the app itself; never cache data from EarthScope or GeyserTimes
        globPatterns: ['**/*.{js,css,html,png,svg}'],
        navigateFallbackDenylist: [/^\/api/],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
      },
    }),
  ],
});
