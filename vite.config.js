import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['aflow-icon.svg', 'aflow-logo.png', 'apple-touch-icon-180x180.png'],
      workbox: {
        cacheId: 'arestv-v1',
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        // Shton trajtuesin e njoftimeve push (public/push-sw.js) brenda service
        // worker-it të gjeneruar — kështu vazhdon të funksionojë edhe kur app-i
        // është i mbyllur, pa ndryshuar strategjinë generateSW ekzistuese.
        importScripts: ['push-sw.js'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-cache',
              expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 }
            }
          }
        ]
      },
      manifest: {
        name: 'A Flow',
        short_name: 'AFlow',
        description: 'App moderne për menaxhimin e financave dhe faturave',
        theme_color: '#10141a',
        background_color: '#10141a',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        scope: '/',
        lang: 'sq',
        categories: ['finance', 'business', 'productivity'],
        // Shkurtoret te ikona e app-it (mbaje gishtin mbi ikonë / klik i djathtë te taskbar) — i trajton App.jsx
        shortcuts: [
          { name: 'Faturë e re',   short_name: 'Faturë',   url: '/?shortcut=invoice', icons: [{ src: 'shortcut-invoice.png', sizes: '192x192', type: 'image/png' }] },
          { name: 'Shpenzim i ri', short_name: 'Shpenzim', url: '/?shortcut=expense', icons: [{ src: 'shortcut-expense.png', sizes: '192x192', type: 'image/png' }] },
          { name: 'Detyrë e re',   short_name: 'Detyrë',   url: '/?shortcut=task',    icons: [{ src: 'shortcut-task.png',    sizes: '192x192', type: 'image/png' }] },
        ],
        icons: [
          { src: 'pwa_icon_192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa_icon_512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      }
    })
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          recharts: ['recharts'],
          lucide: ['lucide-react'],
        }
      }
    }
  }
})
