import { Screen, Eyebrow, Title, Button, ErrorBanner } from '../components/ui.jsx'
import { CardListSkeleton } from '../components/Skeleton.jsx'
import { ChevronRightIcon, Mark, PlusIcon } from '../components/icons.jsx'

export default function TemplateListScreen({ templates, onSelect, onNew, onManageExercises, notice, onDismissNotice }) {
  return (
    <Screen>
      <div className="mb-6 flex items-center justify-between">
        <Mark className="h-7 w-auto" title="Max Lifts" />
      </div>
      <Eyebrow>Let's get it</Eyebrow>
      <Title>Today's workout</Title>

      <ErrorBanner message={notice} onDismiss={onDismissNotice} />

      <div className="mb-6">
        {templates === null ? (
          <CardListSkeleton />
        ) : templates.length === 0 ? (
          <p className="rounded-2xl border-2 border-dashed border-mist p-5 text-base text-charcoal">
            No workouts yet. Create one below.
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {templates.map((t) => (
              <li key={t.template_id}>
                <button
                  type="button"
                  onClick={() => onSelect(t.template_id)}
                  className="flex w-full items-center gap-3 rounded-2xl border-2 border-mist bg-ivory p-5 text-left transition duration-150 active:scale-[0.98] active:border-slate"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-lg font-bold text-charcoal">{t.name}</span>
                    <span className="mt-1 block text-sm leading-snug text-charcoal">
                      {t.exercises.map((e) => e.name).join(' · ')}
                    </span>
                  </span>
                  <ChevronRightIcon className="size-6 shrink-0 text-charcoal" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-auto flex flex-col gap-3">
        <Button variant="dashed" onClick={onNew}>
          <PlusIcon className="size-5" /> New workout
        </Button>
        <Button variant="secondary" onClick={onManageExercises}>
          Manage exercises
        </Button>
      </div>
    </Screen>
  )
}
