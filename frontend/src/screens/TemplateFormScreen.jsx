// Create a workout, or (with `initial`) edit one: rename it, change which exercises are in it
// and their order, or remove it. The number on each picked exercise is its order in the workout.
import { useState } from 'react'
import { Screen, BackButton, Title, SectionLabel, TextInput, Button, ErrorBanner, RemoveControl } from '../components/ui.jsx'
import { RowListSkeleton } from '../components/Skeleton.jsx'

export default function TemplateFormScreen({ initial, exercises, onSave, onRemove, onBack }) {
  const editing = Boolean(initial)
  const [name, setName] = useState(initial?.name ?? '')
  const [selectedIds, setSelectedIds] = useState(() => initial?.exercises.map((e) => e.exercise_id) ?? [])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  function toggleExercise(id) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  async function handleSave() {
    if (!name.trim() || selectedIds.length === 0 || saving) return
    setSaving(true)
    setError(null)
    try {
      await onSave(name.trim(), selectedIds)
    } catch (err) {
      setError(`Workout not saved. ${err.message}`)
      setSaving(false)
    }
  }

  const categories = exercises ? [...new Set(exercises.map((e) => e.category))] : []
  const count = selectedIds.length
  const changed =
    !editing ||
    name.trim() !== initial.name ||
    selectedIds.join(',') !== initial.exercises.map((e) => e.exercise_id).join(',')

  return (
    <Screen>
      <BackButton onClick={onBack} />
      <Title>{editing ? 'Edit workout' : 'New workout'}</Title>

      <TextInput
        id="template-name"
        label="Name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="e.g. Push Day"
        autoComplete="off"
        enterKeyHint="done"
      />

      <SectionLabel>Exercises</SectionLabel>
      <p className="-mt-1 mb-3 text-sm text-charcoal">Tap to add or take out. The number is the order you'll do them in.</p>
      {exercises === null ? (
        <RowListSkeleton rows={5} label="Loading exercises…" />
      ) : (
        categories.map((cat) => (
          <section key={cat ?? 'none'} className="mb-5">
            <p className="mb-2 text-sm font-semibold text-charcoal">{cat || 'Other'}</p>
            <ul className="flex flex-col gap-2">
              {exercises
                .filter((e) => e.category === cat)
                .map((ex) => {
                  const position = selectedIds.indexOf(ex.id) + 1
                  const selected = position > 0
                  return (
                    <li key={ex.id}>
                      <button
                        type="button"
                        aria-pressed={selected}
                        aria-label={selected ? `${ex.name}, number ${position} in this workout` : ex.name}
                        onClick={() => toggleExercise(ex.id)}
                        className={`flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl border-2 bg-ivory px-4 text-left transition duration-150 active:scale-[0.98] ${
                          selected ? 'border-slate' : 'border-mist'
                        }`}
                      >
                        <span className={`text-base text-charcoal ${selected ? 'font-bold' : 'font-semibold'}`}>{ex.name}</span>
                        <span
                          className={`flex size-8 shrink-0 items-center justify-center rounded-lg border-2 text-sm font-bold tabular-nums ${
                            selected ? 'border-slate bg-slate text-ivory' : 'border-mist'
                          }`}
                          aria-hidden="true"
                        >
                          {selected ? position : ''}
                        </span>
                      </button>
                    </li>
                  )
                })}
            </ul>
          </section>
        ))
      )}

      <div className="sticky bottom-0 -mx-5 mt-auto bg-ivory px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.5rem)]">
        <ErrorBanner message={error} />
        <Button onClick={handleSave} disabled={!name.trim() || count === 0 || saving || !changed}>
          {saving
            ? 'Saving…'
            : editing
              ? changed
                ? `Save changes (${count} ${count === 1 ? 'exercise' : 'exercises'})`
                : 'No changes yet'
              : `Save workout (${count} ${count === 1 ? 'exercise' : 'exercises'})`}
        </Button>
        {editing && onRemove && (
          <RemoveControl
            label={`Remove ${initial.name}`}
            explanation="It disappears from your workouts. Any sessions you've logged with it, and every lift's history, are kept."
            onRemove={onRemove}
          />
        )}
      </div>
    </Screen>
  )
}
