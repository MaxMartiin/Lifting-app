// Generates every app icon from the shared mark geometry and the palette in src/index.css.
//   npm run icons
// Outputs to public/: icon.svg, favicon.svg, pwa-192x192.png, pwa-512x512.png,
// pwa-maskable-512x512.png, apple-touch-icon.png
import { writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { MARK_SHAPES } from '../src/brand/mark.js'
import { readPalette } from './palette.mjs'

const palette = readPalette()
const out = (name) => fileURLToPath(new URL(`../public/${name}`, import.meta.url))

// The mark extends at most 160px from the centre of the 512 grid.
// Maskable safe zone = circle of radius 40% (204.8px), so scale <= 1.28 stays safe.
const MAX_MARK_RADIUS = 160
const SAFE_RADIUS = 512 * 0.4

function iconSvg({ size = 512, scale = 1, cornerRadius = 0 }) {
  const shapes = MARK_SHAPES.map(
    (s) => `<rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" rx="${s.r}" fill="${palette[s.tone]}"/>`,
  ).join('')
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="${size}" height="${size}">`,
    `<rect width="512" height="512" rx="${cornerRadius}" fill="${palette.ivory}"/>`,
    `<g transform="translate(256 256) scale(${scale}) translate(-256 -256)">${shapes}</g>`,
    `</svg>`,
  ].join('')
}

async function png(name, size, opts) {
  await sharp(Buffer.from(iconSvg({ ...opts, size })))
    .png()
    .toFile(out(name))
  console.log(`  ${name} (${size}×${size})`)
}

const MASKABLE_SCALE = 1.0
if (MAX_MARK_RADIUS * MASKABLE_SCALE > SAFE_RADIUS) {
  throw new Error('Maskable mark would leave the 80% safe zone')
}

console.log('Generating icons into public/')
await writeFile(out('icon.svg'), iconSvg({ scale: 1.2 }) + '\n')
console.log('  icon.svg')
await writeFile(out('favicon.svg'), iconSvg({ scale: 1.35, cornerRadius: 112 }) + '\n')
console.log('  favicon.svg')
await png('pwa-192x192.png', 192, { scale: 1.2 })
await png('pwa-512x512.png', 512, { scale: 1.2 })
await png('pwa-maskable-512x512.png', 512, { scale: MASKABLE_SCALE })
await png('apple-touch-icon.png', 180, { scale: 1.15 }) // iOS rounds the corners itself; no transparency
console.log('Done.')
