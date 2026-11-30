import { Screen, Eyebrow, Title, Button, ErrorBanner, InfoBanner } from '../components/ui.jsx'
import { CardListSkeleton } from '../components/Skeleton.jsx'
import { ChevronRightIcon, Mark, PencilIcon, PlusIcon } from '../components/icons.jsx'

export default function TemplateListScreen({
  templates,
  onSelect,
  onEdit,
  onNew,
  onManageExercises,
  notice,
  onDismissNotice,
  info,
  onDismissInfo,
}) {
  return (
    <Screen>
      <div className="mb-6 flex items-center justify-between">
        <Mark className="h-7 w-auto" title="Max Lifts" />
      </div>
      <Eyebrow>Let's get it</Eyebrow>
      <Title>Today's workout</Title>

      <ErrorBanner message={notice} onDismiss={onDismissNotice} />
      <InfoBanner message={info} onDismiss={onDismissInfo} />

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
              <li key={t.template_id} className="flex items-stretch rounded-2xl border-2 border-mist bg-ivory">
                <button
                  type="button"
                  onClick={() => onSelect(t.template_id)}
                  aria-label={`Start ${t.name}`}
                  className="flex min-w-0 flex-1 items-center gap-3 rounded-l-2xl p-5 pr-3 text-left transition duration-150 active:scale-[0.98]"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-lg font-bold text-charcoal">{t.name}</span>
                    <span className="mt-1 block text-sm leading-snug text-charcoal">
                      {t.exercises.length ? t.exercises.map((e) => e.name).join(' · ') : 'No exercises yet. Tap Edit to add some.'}
                    </span>
                  </span>
                  <ChevronRightIcon className="size-6 shrink-0 text-charcoal" />
                </button>
                <button
                  type="button"
                  onClick={() => onEdit(t)}
                  aria-label={`Edit ${t.name}`}
                  className="flex w-16 shrink-0 flex-col items-center justify-center gap-1 rounded-r-2xl border-l-2 border-mist text-xs font-bold text-charcoal transition active:scale-95"
                >
                  <PencilIcon className="size-5" />
                  Edit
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
