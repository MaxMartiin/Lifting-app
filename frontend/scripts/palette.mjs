// Reads the Ink wash palette from src/index.css (the single source of truth),
// so build-time files (manifest, icons, meta tags) never hardcode hex values.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const CSS_PATH = fileURLToPath(new URL('../src/index.css', import.meta.url))
const NAMES = ['ivory', 'charcoal', 'mist', 'slate']

export function readPalette() {
  const css = readFileSync(CSS_PATH, 'utf8')
  const palette = {}
  for (const name of NAMES) {
    const match = css.match(new RegExp(`--color-${name}:\\s*(#[0-9a-fA-F]{6})`))
    if (!match) throw new Error(`--color-${name} not found in src/index.css`)
    palette[name] = match[1]
  }
  return palette
}
