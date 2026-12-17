import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';
import pkg from './package.json' with { type: 'json' };

export default defineConfig({
  base: './', // funziona anche dentro una sottocartella
  define: { __VERSIONE__: JSON.stringify(pkg.version) },
  server: { port: 8440, strictPort: true },
  plugins: [react(), VitePWA({
    registerType: 'prompt', // l'aggiornamento lo decide chi studia, mai a metà lezione
    includeAssets: ['icone/*.png', 'icone/*.svg'],
    workbox: { globPatterns: ['**/*.{js,css,html,woff2,png,svg}'], globIgnores: ['**/inter-{cyrillic,greek,vietnamese}*'], cleanupOutdatedCaches: true },
    manifest: {
      id: 'manabu', name: 'Manabu', short_name: 'Manabu', description: 'Il giapponese, un carattere alla volta.', lang: 'it', dir: 'ltr',
      start_url: './', scope: './', display: 'standalone', orientation: 'portrait', background_color: '#f5f1e8', theme_color: '#f5f1e8', categories: ['education'],
      icons: [{ src: 'icone/192.png', sizes: '192x192', type: 'image/png' }, { src: 'icone/512.png', sizes: '512x512', type: 'image/png' }, { src: 'icone/maschera-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }]
    }
  })],
  build: { chunkSizeWarningLimit: 900 },
  test: { include: ['test/**/*.test.ts'] }
});
