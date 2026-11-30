import { Screen, BackButton, Title, SectionLabel, Card, Button, ErrorBanner } from '../components/ui.jsx'
import { RowListSkeleton } from '../components/Skeleton.jsx'
import { PlusIcon } from '../components/icons.jsx'

export default function ManageExercisesScreen({ exercises, onNew, onBack, notice, onDismissNotice }) {
  const categories = exercises ? [...new Set(exercises.map((e) => e.category))] : []

  return (
    <Screen>
      <BackButton onClick={onBack} />
      <Title>Exercises</Title>

      <ErrorBanner message={notice} onDismiss={onDismissNotice} />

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
                  <div key={ex.id} className="flex min-h-14 items-center justify-between px-4">
                    <span className="font-semibold text-charcoal">{ex.name}</span>
                    <span className="text-sm tabular-nums text-charcoal">+{ex.increment} lbs</span>
                  </div>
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
