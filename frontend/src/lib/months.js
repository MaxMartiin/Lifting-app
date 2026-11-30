// "2026-08" helpers for the progress graph.

export function monthLabel(month, withYear = false) {
  const [y, m] = month.split('-').map(Number)
  return new Date(y, m - 1, 1).toLocaleString('en-US', withYear ? { month: 'short', year: 'numeric' } : { month: 'short' })
}

export function monthIndex(month) {
  const [y, m] = month.split('-').map(Number)
  return y * 12 + (m - 1)
}
