import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { readPalette } from './scripts/palette.mjs'
import { MARK_SHAPES, MARK_VIEWBOX } from './src/brand/mark.js'

// Hex values come from src/index.css, so the manifest and meta tags can't drift from the theme.
const palette = readPalette()

// The static pre-JS splash mark, from the same geometry as <Mark/> and the PNG icons.
const splashMark =
  `<svg viewBox="${MARK_VIEWBOX}" class="h-16 w-auto" aria-hidden="true">` +
  MARK_SHAPES.map(
    (s) => `<rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" rx="${s.r}" class="fill-${s.tone}"/>`,
  ).join('') +
  `</svg>`

// Replaces %PALETTE_IVORY% (etc.) and %SPLASH_MARK% in index.html.
const htmlTokens = {
  name: 'html-tokens',
  transformIndexHtml: (html) =>
    html
      .replace('%SPLASH_MARK%', splashMark)
      .replace(/%PALETTE_(\w+)%/g, (m, name) => palette[name.toLowerCase()] ?? m),
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    htmlTokens,
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false, // registered in src/lib/registerUpdates.js (auto-reload when idle)
      includeAssets: ['favicon.svg', 'icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Max Lifts',
        short_name: 'Max Lifts',
        description: 'Progressive overload tracker',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: palette.ivory,
        theme_color: palette.ivory,
        icons: [
          { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // App shell only. There is deliberately NO runtimeCaching: API requests always go
        // to the network, and are never cached or queued. A half-saved set is worse than no set.
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
      },
    }),
  ],
})
