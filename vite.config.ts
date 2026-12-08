import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icon-192.png', 'icon-512.png'],
      manifest: {
        name: 'Pulse — AI news, made simple',
        short_name: 'Pulse',
        description: 'Your daily AI news, explained in simple words.',
        theme_color: '#E5177A',
        background_color: '#E5177A',
        display: 'standalone',
        start_url: '.',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png}'],
        runtimeCaching: [
          { urlPattern: /\/data\/.*\.json$/, handler: 'NetworkFirst', options: { cacheName: 'pulse-data', expiration: { maxEntries: 60 } } },
          { urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/, handler: 'CacheFirst', options: { cacheName: 'fonts', expiration: { maxEntries: 20 } } },
          { urlPattern: /^https:\/\/i\.ytimg\.com\/.*/, handler: 'CacheFirst', options: { cacheName: 'thumbs', expiration: { maxEntries: 80, maxAgeSeconds: 604800 } } },
        ],
      },
    }),
  ],
})
