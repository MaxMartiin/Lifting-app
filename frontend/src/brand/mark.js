// The Lifting mark: a loaded barbell seen from the front.
// Plain data on a 512×512 grid, shared by <Mark/> (in-app) and
// scripts/generate-icons.mjs (PWA PNGs). The whole mark sits inside a
// 160px radius of the centre, comfortably within the maskable safe zone (204.8px).
//
// tone → palette token name (see src/index.css)

const half = [
  { tone: 'slate', x: 116, y: 196, w: 28, h: 120, r: 10 }, // outer plate
  { tone: 'slate', x: 150, y: 160, w: 36, h: 192, r: 12 }, // inner plate
  { tone: 'charcoal', x: 192, y: 224, w: 14, h: 64, r: 5 }, // collar
]

const mirror = (s) => ({ ...s, x: 512 - s.x - s.w })

export const MARK_SHAPES = [
  { tone: 'charcoal', x: 96, y: 244, w: 320, h: 24, r: 12 }, // bar
  ...half,
  ...half.map(mirror),
]

/** Tight bounding box of the mark, for in-app rendering without padding. */
export const MARK_VIEWBOX = '92 156 328 200'
