import { useState } from 'react'
import { Screen, Eyebrow, SectionLabel, Button, Card, ErrorBanner } from '../components/ui.jsx'
import { Skeleton, SkeletonGroup } from '../components/Skeleton.jsx'
import { ChartIcon, CheckIcon, ChevronRightIcon, DotIcon, MinusIcon, PlusIcon, XIcon } from '../components/icons.jsx'

const REP_MIN = 5
const REP_MAX = 8
const WEIGHT_STEP = 5
const DEFAULT_WEIGHT = 45

function recommendedWeight(rec) {
  return rec?.recommended_weight ?? rec?.weight ?? null
}

/** "Dec 8" from the server's UTC timestamp (sent without a timezone suffix). */
function shortDate(iso) {
  if (!iso) return null
  const d = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(iso) ? iso : `${iso}Z`)
  if (Number.isNaN(d.getTime())) return null
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

/** Top set from the last workout with this lift. Hidden when the lift has no history. */
function LastTime({ topSet }) {
  if (!topSet) return null
  const date = shortDate(topSet.date)
  return (
    <p className="mb-5 -mt-2 text-base font-semibold text-charcoal">
      Last time: <span className="font-bold tabular-nums">{topSet.weight} × {topSet.reps}</span>
      {date && <span> · {date}</span>}
    </p>
  )
}

export default function WorkoutScreen({
  templateName,
  exercise,
  allExercises,
  setsToday,
  completedIds,
  onLogSet,
  onRemoveSet,
  onOpenProgress,
  onSelectExercise,
  onFinishWorkout,
  onEndWorkout,
  totalSets,
  allDone,
}) {
  const recWeight = recommendedWeight(exercise.recommendation)

  return (
    <Screen>
      <Eyebrow>{templateName}</Eyebrow>
      <div className="mb-5 flex items-start justify-between gap-3">
        <h1 className="text-[2rem] leading-tight font-bold tracking-tight text-charcoal">{exercise.name}</h1>
        <button
          type="button"
          onClick={onOpenProgress}
          aria-label={`${exercise.name} progress`}
          className="mt-0.5 inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border-2 border-mist px-3 text-sm font-bold text-charcoal transition active:scale-95"
        >
          <ChartIcon className="size-4" /> Progress
        </button>
      </div>

      <LastTime topSet={exercise.last_top_set} />

      {/* Keyed so the weight resets whenever the exercise or its recommendation changes. */}
      <LogPanel
        key={`${exercise.exercise_id}:${recWeight}`}
        note={exercise.recommendation?.note}
        initialWeight={recWeight ?? DEFAULT_WEIGHT}
        onLogSet={onLogSet}
      />

      {setsToday.length > 0 && <TodaysSets sets={setsToday} onRemoveSet={onRemoveSet} />}

      <section aria-labelledby="exercise-list" className="mb-6">
        <SectionLabel id="exercise-list">Exercises</SectionLabel>
        <ul className="flex flex-col gap-2">
          {allExercises.map((ex) => {
            const isActive = ex.exercise_id === exercise.exercise_id
            const isDone = completedIds.includes(ex.exercise_id)
            return (
              <li key={ex.exercise_id}>
                <button
                  type="button"
                  onClick={() => onSelectExercise(ex.exercise_id)}
                  aria-current={isActive ? 'step' : undefined}
                  className={`flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl border-2 bg-ivory px-4 text-left transition duration-150 active:scale-[0.98] ${
                    isActive ? 'border-slate' : 'border-mist'
                  }`}
                >
                  <span className={`text-base text-charcoal ${isActive ? 'font-bold' : 'font-semibold'}`}>{ex.name}</span>
                  <span className="flex shrink-0 items-center gap-1.5 text-sm font-bold text-charcoal">
                    {isActive && (
                      <>
                        <DotIcon className="size-4 text-slate" /> Now
                      </>
                    )}
                    {isDone && !isActive && (
                      <>
                        <CheckIcon className="size-4" /> Done
                      </>
                    )}
                    {!isActive && !isDone && <ChevronRightIcon className="size-5" />}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </section>

      {allDone && (
        <Button className="mb-3 animate-fade-in" onClick={onFinishWorkout}>
          <CheckIcon className="size-5" /> Finish workout
        </Button>
      )}

      {!allDone && <EndEarly totalSets={totalSets} onEnd={onEndWorkout} />}
    </Screen>
  )
}

/**
 * Today's sets for the current lift. Each one can be removed (two taps: Remove, then confirm).
 * Sets logged by the app before this update have no id, so they can't be removed here.
 */
function TodaysSets({ sets, onRemoveSet }) {
  const [confirmId, setConfirmId] = useState(null)
  const [busyId, setBusyId] = useState(null)
  const [error, setError] = useState(null)
  const [warning, setWarning] = useState(null)

  async function remove(set) {
    setBusyId(set.id)
    setError(null)
    setWarning(null)
    try {
      const warn = await onRemoveSet(set)
      setConfirmId(null)
      if (warn) setWarning(warn)
    } catch (err) {
      setError(`Set not removed. ${err.message}`)
    } finally {
      setBusyId(null)
    }
  }

  const hasLegacy = sets.some((s) => s.id == null)

  return (
    <section aria-labelledby="todays-sets" className="mb-6 animate-fade-in">
      <SectionLabel id="todays-sets">Today's sets</SectionLabel>
      <ErrorBanner message={error} />
      <ErrorBanner message={warning} onDismiss={() => setWarning(null)} />
      <Card className="divide-y-2 divide-mist">
        {sets.map((s, i) => {
          const label = `Set ${i + 1}`
          const detail = `${s.weight} lbs × ${s.reps}`
          if (s.id != null && confirmId === s.id) {
            return (
              <div key={s.id} className="flex items-center gap-2 px-3 py-2.5 animate-fade-in">
                <span className="min-w-0 flex-1 text-sm font-bold text-charcoal">
                  Remove {label.toLowerCase()} ({detail})?
                </span>
                <button
                  type="button"
                  onClick={() => setConfirmId(null)}
                  disabled={busyId === s.id}
                  className="min-h-11 rounded-xl border-2 border-mist px-3 text-sm font-semibold text-charcoal active:scale-95"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => remove(s)}
                  disabled={busyId === s.id}
                  className="min-h-11 rounded-xl bg-slate px-3 text-sm font-bold text-ivory active:scale-95 disabled:opacity-40"
                >
                  {busyId === s.id ? 'Removing…' : 'Remove'}
                </button>
              </div>
            )
          }
          return (
            <div key={s.id ?? `legacy-${i}`} className="flex items-center gap-3 py-1.5 pr-2 pl-4 text-base">
              <span className="text-charcoal">{label}</span>
              <span className="flex-1 text-right font-bold tabular-nums text-charcoal">{detail}</span>
              {s.id != null ? (
                <button
                  type="button"
                  aria-label={`Remove ${label.toLowerCase()}, ${detail}`}
                  onClick={() => setConfirmId(s.id)}
                  className="flex size-11 shrink-0 items-center justify-center rounded-xl text-charcoal active:scale-90"
                >
                  <XIcon className="size-5" />
                </button>
              ) : (
                <span className="size-11 shrink-0" aria-hidden="true" />
              )}
            </div>
          )
        })}
      </Card>
      {hasLegacy && (
        <p className="mt-2 text-xs text-charcoal">Sets logged before the last update can't be removed here.</p>
      )}
    </section>
  )
}

/** Ends the workout before every lift is done. Takes a second tap to confirm, so a stray tap can't end it. */
function EndEarly({ totalSets, onEnd }) {
  const [confirming, setConfirming] = useState(false)

  if (!confirming) {
    return (
      <Button variant="secondary" className="mt-2" onClick={() => setConfirming(true)}>
        End workout
      </Button>
    )
  }

  return (
    <div role="alertdialog" aria-labelledby="end-title" className="mt-2 rounded-2xl border-2 border-slate p-4 animate-fade-in">
      <p id="end-title" className="mb-1 text-base font-bold text-charcoal">End this workout now?</p>
      <p className="mb-4 text-sm text-charcoal">
        {totalSets > 0
          ? `Your ${totalSets} logged ${totalSets === 1 ? 'set is' : 'sets are'} already saved.`
          : 'No sets logged yet, so nothing will be recorded.'}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={() => setConfirming(false)}>
          Keep going
        </Button>
        <Button onClick={onEnd}>End workout</Button>
      </div>
    </div>
  )
}

function LogPanel({ note, initialWeight, onLogSet }) {
  const [weight, setWeight] = useState(initialWeight)
  const [selectedReps, setSelectedReps] = useState(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const [warning, setWarning] = useState(null)

  function adjustWeight(delta) {
    setWeight((w) => Math.max(0, Math.round((w + delta) * 10) / 10))
  }

  async function handleLog() {
    if (selectedReps === null || saving) return
    setSaving(true)
    setError(null)
    setWarning(null)
    try {
      const warn = await onLogSet(weight, selectedReps)
      setSelectedReps(null)
      if (warn) setWarning(warn)
    } catch (err) {
      setError(`Set not saved. ${err.message}`)
    } finally {
      setSaving(false)
    }
  }

  const rows = [
    [1, 2, 3, 4],
    [5, 6, 7, 8],
    [9, 10, 11, 12],
  ]

  return (
    <>
      <Card className="mb-5 p-4">
        {note && <p className="mb-3 text-center text-sm font-semibold text-charcoal">{note}</p>}
        <div className="flex items-center justify-between gap-3">
          <StepButton label={`Decrease weight by ${WEIGHT_STEP}`} onClick={() => adjustWeight(-WEIGHT_STEP)}>
            <MinusIcon className="size-7" />
          </StepButton>
          <div className="text-center" aria-live="polite">
            <div className="text-6xl font-bold tabular-nums tracking-tight text-charcoal">{weight}</div>
            <div className="mt-1 text-sm font-semibold text-charcoal">lbs</div>
          </div>
          <StepButton label={`Increase weight by ${WEIGHT_STEP}`} onClick={() => adjustWeight(WEIGHT_STEP)}>
            <PlusIcon className="size-7" />
          </StepButton>
        </div>
      </Card>

      <section aria-labelledby="reps-label" className="mb-5">
        <SectionLabel id="reps-label">Reps</SectionLabel>
        <div className="flex flex-col gap-2">
          {rows.map((row) => {
            const isTarget = row[0] === REP_MIN
            const buttons = (
              <div className="grid grid-cols-4 gap-2">
                {row.map((n) => (
                  <RepButton key={n} n={n} selected={selectedReps === n} onClick={() => setSelectedReps(n)} />
                ))}
              </div>
            )
            return isTarget ? (
              <div key="target" className="rounded-2xl border-2 border-dashed border-slate p-1.5">
                <p className="px-1.5 pb-1.5 text-xs font-bold uppercase tracking-[0.14em] text-charcoal">
                  Target range · {REP_MIN}–{REP_MAX}
                </p>
                {buttons}
              </div>
            ) : (
              <div key={row[0]} className="px-2">{buttons}</div>
            )
          })}
        </div>
      </section>

      <ErrorBanner message={error} onRetry={handleLog} />
      <ErrorBanner message={warning} onDismiss={() => setWarning(null)} />

      <Button className="mb-6" onClick={handleLog} disabled={selectedReps === null || saving}>
        {saving ? 'Saving…' : selectedReps ? `Log ${weight} lbs × ${selectedReps}` : 'Select reps to log'}
      </Button>
    </>
  )
}

function StepButton({ label, onClick, children }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="flex size-16 shrink-0 items-center justify-center rounded-2xl border-2 border-mist bg-ivory text-charcoal transition duration-150 active:scale-90"
    >
      {children}
    </button>
  )
}

function RepButton({ n, selected, onClick }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={`${n} reps`}
      onClick={onClick}
      className={`h-14 rounded-xl border-2 text-xl font-bold tabular-nums transition duration-150 active:scale-90 ${
        selected ? 'border-slate bg-slate text-ivory' : 'border-mist bg-ivory text-charcoal'
      }`}
    >
      {n}
    </button>
  )
}

export function WorkoutSkeleton() {
  return (
    <Screen>
      <SkeletonGroup label="Starting workout…">
        <Skeleton className="mb-3 h-3 w-24" />
        <Skeleton className="mb-6 h-8 w-3/5" />
        <div className="mb-5 flex items-center justify-between gap-3 rounded-2xl border-2 border-mist p-4">
          <Skeleton className="size-16 rounded-2xl" />
          <Skeleton className="h-14 w-24" />
          <Skeleton className="size-16 rounded-2xl" />
        </div>
        <Skeleton className="mb-3 h-3 w-12" />
        <div className="mb-5 grid grid-cols-4 gap-2">
          {Array.from({ length: 12 }, (_, i) => (
            <Skeleton key={i} className="h-14" />
          ))}
        </div>
        <Skeleton className="mb-6 h-14 rounded-2xl" />
        <Skeleton className="mb-3 h-3 w-20" />
        <div className="flex flex-col gap-2">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-14 rounded-2xl" />
          ))}
        </div>
      </SkeletonGroup>
    </Screen>
  )
}
