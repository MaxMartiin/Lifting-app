import { useState } from 'react'
import { Screen, BackButton, Title, SectionLabel, TextInput, Button, ErrorBanner } from '../components/ui.jsx'
import { RowListSkeleton } from '../components/Skeleton.jsx'
import { CheckIcon } from '../components/icons.jsx'

export default function NewTemplateScreen({ exercises, onSave, onBack }) {
  const [name, setName] = useState('')
  const [selectedIds, setSelectedIds] = useState([])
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

  return (
    <Screen>
      <BackButton onClick={onBack} />
      <Title>New workout</Title>

      <TextInput
        id="template-name"
        label="Name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="e.g. Push Day"
        autoComplete="off"
        enterKeyHint="done"
      />

      <SectionLabel>Select exercises</SectionLabel>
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
                  const selected = selectedIds.includes(ex.id)
                  return (
                    <li key={ex.id}>
                      <button
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleExercise(ex.id)}
                        className={`flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl border-2 bg-ivory px-4 text-left transition duration-150 active:scale-[0.98] ${
                          selected ? 'border-slate' : 'border-mist'
                        }`}
                      >
                        <span className={`text-base text-charcoal ${selected ? 'font-bold' : 'font-semibold'}`}>
                          {ex.name}
                        </span>
                        <span
                          className={`flex size-7 shrink-0 items-center justify-center rounded-lg border-2 ${
                            selected ? 'border-slate bg-slate text-ivory' : 'border-mist'
                          }`}
                        >
                          {selected && <CheckIcon className="size-4" />}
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
        <Button onClick={handleSave} disabled={!name.trim() || count === 0 || saving}>
          {saving ? 'Saving…' : `Save workout (${count} ${count === 1 ? 'exercise' : 'exercises'})`}
        </Button>
      </div>
    </Screen>
  )
}
