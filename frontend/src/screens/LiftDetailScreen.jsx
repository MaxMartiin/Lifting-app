import { useEffect, useState } from 'react'
import { api } from '../lib/api.js'
import { monthLabel } from '../lib/months.js'
import { Screen, BackButton, Eyebrow, SectionLabel, Card, ErrorBanner } from '../components/ui.jsx'
import { Skeleton, SkeletonGroup } from '../components/Skeleton.jsx'
import ProgressChart from '../components/ProgressChart.jsx'
import { PencilIcon } from '../components/icons.jsx'

const MONTHS = 12

export default function LiftDetailScreen({ exerciseId, name, onBack, backLabel, onEdit }) {
  const [history, setHistory] = useState(null) // null = loading
  const [error, setError] = useState(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    api(`/exercises/${exerciseId}/history?months=${MONTHS}`)
      .then((h) => !cancelled && setHistory(h))
      .catch((err) => !cancelled && setError(`Couldn't load progress. ${err.message}`))
    return () => {
      cancelled = true
    }
  }, [exerciseId, attempt])

  function retry() {
    setError(null)
    setHistory(null)
    setAttempt((n) => n + 1)
  }

  const points = history?.points ?? []

  return (
    <Screen>
      <div className="flex items-start justify-between">
        <BackButton onClick={onBack} label={backLabel} />
        {onEdit && (
          <button
            type="button"
            onClick={onEdit}
            className="inline-flex min-h-12 items-center gap-1.5 rounded-xl border-2 border-mist px-3 text-sm font-bold text-charcoal transition active:scale-95"
          >
            <PencilIcon className="size-4" /> Edit lift
          </button>
        )}
      </div>
      <Eyebrow>Progress · last {MONTHS} months</Eyebrow>
      <h1 className="mb-6 text-[2rem] leading-tight font-bold tracking-tight text-charcoal">{history?.name ?? name}</h1>

      {error ? (
        <ErrorBanner message={error} onRetry={retry} />
      ) : history === null ? (
        <DetailSkeleton />
      ) : points.length === 0 ? (
        <p className="rounded-2xl border-2 border-dashed border-mist p-5 text-base text-charcoal">
          No sets logged for this lift in the last {MONTHS} months yet. Your graph starts with your first set.
        </p>
      ) : (
        <>
          <Summary points={points} />
          {points.length > 1 && (
            <section aria-labelledby="graph-label" className="mb-6">
              <SectionLabel id="graph-label">Best set per month</SectionLabel>
              <ProgressChart points={points} />
            </section>
          )}
          <MonthTable points={points} />
        </>
      )}
    </Screen>
  )
}

function Summary({ points }) {
  const latest = points[points.length - 1]
  const lowest = points.reduce((lo, p) => (p.best_weight < lo.best_weight ? p : lo), points[0])
  const diff = Math.round((latest.best_weight - lowest.best_weight) * 10) / 10

  let change
  if (points.length === 1) change = `First month logged: ${monthLabel(latest.month, true)}.`
  else if (lowest === latest) change = `This month is your lowest in the last ${MONTHS} months.`
  else if (diff > 0) change = `↑ Up ${diff} lbs from your lowest, ${lowest.best_weight} × ${lowest.reps} in ${monthLabel(lowest.month, true)}.`
  else change = `Same weight as your lowest, ${lowest.best_weight} × ${lowest.reps} in ${monthLabel(lowest.month, true)}.`

  return (
    <Card className="mb-6 p-5">
      <p className="text-xs font-bold uppercase tracking-[0.14em] text-charcoal">Latest best · {monthLabel(latest.month, true)}</p>
      <p className="mt-1 text-5xl font-bold tracking-tight tabular-nums text-charcoal">
        {latest.best_weight}
        <span className="ml-1 text-xl"> lbs × {latest.reps}</span>
      </p>
      <p className="mt-3 text-sm leading-snug font-semibold text-charcoal">{change}</p>
    </Card>
  )
}

function MonthTable({ points }) {
  return (
    <section aria-labelledby="months-label">
      <SectionLabel id="months-label">By month</SectionLabel>
      <Card>
        <table className="w-full text-base">
          <thead className="sr-only">
            <tr>
              <th scope="col">Month</th>
              <th scope="col">Best set</th>
            </tr>
          </thead>
          <tbody className="divide-y-2 divide-mist">
            {[...points].reverse().map((p) => (
              <tr key={p.month}>
                <th scope="row" className="px-4 py-3.5 text-left font-normal text-charcoal">
                  {monthLabel(p.month, true)}
                </th>
                <td className="px-4 py-3.5 text-right font-bold tabular-nums text-charcoal">
                  {p.best_weight} lbs × {p.reps}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </section>
  )
}

function DetailSkeleton() {
  return (
    <SkeletonGroup label="Loading progress…">
      <div className="mb-6 rounded-2xl border-2 border-mist p-5">
        <Skeleton className="mb-3 h-3 w-32" />
        <Skeleton className="mb-3 h-12 w-40" />
        <Skeleton className="h-3.5 w-4/5" />
      </div>
      <Skeleton className="mb-3 h-3 w-36" />
      <Skeleton className="mb-6 h-52 rounded-2xl" />
      <Skeleton className="mb-3 h-3 w-20" />
      <div className="flex flex-col gap-2">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-12 rounded-2xl" />
        ))}
      </div>
    </SkeletonGroup>
  )
}
