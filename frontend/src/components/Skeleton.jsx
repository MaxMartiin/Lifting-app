// Mist blocks that gently pulse in place of content that is loading.

export function Skeleton({ className = '' }) {
  return <div aria-hidden="true" className={`rounded-xl bg-mist animate-shimmer ${className}`} />
}

/** Wraps skeleton content so screen readers hear "Loading…" once. */
export function SkeletonGroup({ label = 'Loading…', children, className = '' }) {
  return (
    <div role="status" aria-live="polite" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  )
}

export function CardListSkeleton({ count = 3 }) {
  return (
    <SkeletonGroup label="Loading workouts…" className="flex flex-col gap-3">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="rounded-2xl border-2 border-mist p-5">
          <Skeleton className="mb-3 h-5 w-2/5" />
          <Skeleton className="h-3.5 w-4/5" />
        </div>
      ))}
    </SkeletonGroup>
  )
}

export function RowListSkeleton({ rows = 4, label }) {
  return (
    <SkeletonGroup label={label}>
      <div className="divide-y-2 divide-mist rounded-2xl border-2 border-mist">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-center justify-between px-4 py-4">
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-3.5 w-12" />
          </div>
        ))}
      </div>
    </SkeletonGroup>
  )
}
