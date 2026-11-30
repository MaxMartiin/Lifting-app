import { Screen, BackButton, Title, SectionLabel, Card, Button, ErrorBanner, InfoBanner } from '../components/ui.jsx'
import { RowListSkeleton } from '../components/Skeleton.jsx'
import { ChevronRightIcon, PlusIcon } from '../components/icons.jsx'

export default function ManageExercisesScreen({ exercises, onNew, onOpen, onBack, notice, onDismissNotice, info, onDismissInfo }) {
  const categories = exercises ? [...new Set(exercises.map((e) => e.category))] : []

  return (
    <Screen>
      <BackButton onClick={onBack} />
      <Title>Exercises</Title>
      {exercises?.length > 0 && <p className="-mt-3 mb-5 text-sm text-charcoal">Tap a lift to see its progress or edit it.</p>}

      <ErrorBanner message={notice} onDismiss={onDismissNotice} />
      <InfoBanner message={info} onDismiss={onDismissInfo} />

      {exercises === null ? (
        <div className="mb-6">
          <RowListSkeleton rows={5} label="Loading exercises…" />
        </div>
      ) : exercises.length === 0 ? (
        <p className="mb-6 rounded-2xl border-2 border-dashed border-mist p-5 text-base text-charcoal">
          No exercises yet. Add your first one below.
        </p>
      ) : (
        categories.map((cat) => (
          <section key={cat ?? 'none'} className="mb-6">
            <SectionLabel>{cat || 'Other'}</SectionLabel>
            <Card className="divide-y-2 divide-mist">
              {exercises
                .filter((e) => e.category === cat)
                .map((ex) => (
                  <button
                    type="button"
                    key={ex.id}
                    onClick={() => onOpen(ex)}
                    aria-label={`${ex.name}, +${ex.increment} lbs increment. View progress`}
                    className="flex min-h-14 w-full items-center gap-3 px-4 text-left transition active:bg-mist/40"
                  >
                    <span className="flex-1 font-semibold text-charcoal">{ex.name}</span>
                    <span className="text-sm tabular-nums text-charcoal">+{ex.increment} lbs</span>
                    <ChevronRightIcon className="size-5 shrink-0 text-charcoal" />
                  </button>
                ))}
            </Card>
          </section>
        ))
      )}

      <Button variant="dashed" className="mt-auto" onClick={onNew}>
        <PlusIcon className="size-5" /> Add exercise
      </Button>
    </Screen>
  )
}
