// Month-by-month best set, drawn as a single slate line on ivory.
// Single series, so there is no legend (the page title names it). Only the lowest and the
// latest points carry direct labels. Tap any month for its exact value; the table on
// the page lists every value, so nothing depends on reading the line.
import { useState } from 'react'
import { monthIndex, monthLabel } from '../lib/months.js'

const W = 340
const H = 210
const PAD = { top: 28, right: 18, bottom: 30, left: 40 }

function niceTicks(min, max, count = 4) {
  const span = Math.max(max - min, 5)
  const raw = span / (count - 1)
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((f) => f * mag).find((s) => s >= raw)
  const lo = Math.floor(min / step) * step
  const hi = Math.ceil(max / step) * step
  const ticks = []
  for (let v = lo; v <= hi + 1e-9; v += step) ticks.push(Math.round(v * 10) / 10)
  return ticks
}

export default function ProgressChart({ points }) {
  const [active, setActive] = useState(null)

  const weights = points.map((p) => p.best_weight)
  const ticks = niceTicks(Math.min(...weights), Math.max(...weights))
  const yMin = ticks[0]
  const yMax = ticks[ticks.length - 1]

  const first = monthIndex(points[0].month)
  const last = monthIndex(points[points.length - 1].month)
  const plotW = W - PAD.left - PAD.right
  const plotH = H - PAD.top - PAD.bottom
  const x = (month) => PAD.left + (last === first ? plotW / 2 : ((monthIndex(month) - first) / (last - first)) * plotW)
  const y = (w) => PAD.top + (1 - (w - yMin) / (yMax - yMin || 1)) * plotH

  const coords = points.map((p) => ({ ...p, cx: x(p.month), cy: y(p.best_weight) }))
  const latestIdx = coords.length - 1
  // Lowest = lightest best set; on ties, the earliest.
  const lowestIdx = coords.reduce((lo, p, i) => (p.best_weight < coords[lo].best_weight ? i : lo), 0)
  const labelled = new Set([lowestIdx, latestIdx])

  // Hit columns: each month owns the band halfway to its neighbours (much bigger than the 8px dot).
  const bands = coords.map((p, i) => {
    const left = i === 0 ? PAD.left - 12 : (coords[i - 1].cx + p.cx) / 2
    const right = i === latestIdx ? W - PAD.right + 12 : (p.cx + coords[i + 1].cx) / 2
    return { left, width: Math.max(right - left, 24) }
  })

  // X labels: first and last month, plus the start of each new year in between.
  const xLabels = coords.filter((p, i) => i === 0 || i === latestIdx || p.month.endsWith('-01'))

  const a = active !== null ? coords[active] : null

  return (
    <figure className="m-0">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="block h-auto w-full touch-pan-y select-none"
        role="img"
        aria-label={`Best set per month. Lowest ${coords[lowestIdx].best_weight} lbs, latest ${coords[latestIdx].best_weight} lbs.`}
        onMouseLeave={() => setActive(null)}
      >
        {/* recessive grid + y labels */}
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} className="stroke-mist" strokeWidth="1" />
            <text x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-charcoal text-[11px] tabular-nums">
              {t}
            </text>
          </g>
        ))}
        {xLabels.map((p) => (
          <text key={p.month} x={p.cx} y={H - 8} textAnchor="middle" className="fill-charcoal text-[11px]">
            {monthLabel(p.month, p.month.endsWith('-01') || p === coords[0])}
          </text>
        ))}

        {/* crosshair */}
        {a && <line x1={a.cx} x2={a.cx} y1={PAD.top - 6} y2={PAD.top + plotH} className="stroke-mist" strokeWidth="2" />}

        {/* the line */}
        {coords.length > 1 && (
          <polyline
            points={coords.map((p) => `${p.cx},${p.cy}`).join(' ')}
            fill="none"
            className="stroke-slate"
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}

        {/* markers with a 2px surface ring */}
        {coords.map((p, i) => (
          <circle
            key={p.month}
            cx={p.cx}
            cy={p.cy}
            r={active === i ? 6 : 4.5}
            className="fill-slate stroke-ivory"
            strokeWidth="2"
          />
        ))}

        {/* direct labels: lowest + latest only */}
        {[...labelled].map((i) => {
          const p = coords[i]
          // The lowest point's label goes underneath (the line rises away from it above);
          // the latest point's label goes above. Either flips if there's no room.
          const roomBelow = PAD.top + plotH - p.cy > 18
          const roomAbove = p.cy - PAD.top > 4
          const below = i === lowestIdx && i !== latestIdx ? roomBelow : !roomAbove
          const anchor = p.cx > W - PAD.right - 30 ? 'end' : p.cx < PAD.left + 30 ? 'start' : 'middle'
          return (
            <text
              key={`l${i}`}
              x={p.cx}
              y={below ? p.cy + 20 : p.cy - 12}
              textAnchor={anchor}
              className="fill-charcoal stroke-ivory text-[12px] font-bold tabular-nums"
              strokeWidth="4"
              strokeLinejoin="round"
              style={{ paintOrder: 'stroke' }}
            >
              {p.best_weight} × {p.reps}
            </text>
          )
        })}

        {/* hit targets (tap / hover) */}
        {bands.map((b, i) => (
          <rect
            key={`h${i}`}
            x={b.left}
            y={0}
            width={b.width}
            height={H}
            fill="transparent"
            onMouseEnter={() => setActive(i)}
            onClick={() => setActive(active === i ? null : i)}
          />
        ))}
      </svg>

      <figcaption className="mt-2 min-h-11 rounded-xl border-2 border-mist px-3 py-2.5 text-sm text-charcoal" aria-live="polite">
        {a ? (
          <>
            <span className="font-bold">{monthLabel(a.month, true)}</span> · best set{' '}
            <span className="font-bold tabular-nums">
              {a.best_weight} lbs × {a.reps}
            </span>
          </>
        ) : (
          'Tap a month to see its best set.'
        )}
      </figcaption>
    </figure>
  )
}
