// Create an exercise, or (with `initial`) edit its name, category and increment, or remove it.
import { useState } from 'react'
import { Screen, BackButton, Title, SectionLabel, Choice, TextInput, Button, ErrorBanner, RemoveControl } from '../components/ui.jsx'

const CATEGORIES = ['Push', 'Pull', 'Legs']
const INCREMENTS = [2.5, 5, 10]

export default function ExerciseFormScreen({ initial, onSave, onRemove, onBack }) {
  const editing = Boolean(initial)
  const [name, setName] = useState(initial?.name ?? '')
  const [category, setCategory] = useState(initial?.category ?? 'Push')
  const [increment, setIncrement] = useState(initial?.increment ?? 5)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  // Keep an unusual existing category/increment selectable instead of silently changing it.
  const categories = CATEGORIES.includes(category) ? CATEGORIES : [...CATEGORIES, category]
  const increments = INCREMENTS.includes(increment) ? INCREMENTS : [...INCREMENTS, increment].sort((a, b) => a - b)

  const changed =
    !editing || name.trim() !== initial.name || category !== initial.category || increment !== initial.increment

  async function handleSave() {
    if (!name.trim() || saving) return
    setSaving(true)
    setError(null)
    try {
      await onSave(name.trim(), category, increment)
    } catch (err) {
      setError(`Exercise not saved. ${err.message}`)
      setSaving(false)
    }
  }

  return (
    <Screen>
      <BackButton onClick={onBack} />
      <Title>{editing ? 'Edit exercise' : 'New exercise'}</Title>

      <TextInput
        id="exercise-name"
        label="Name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="e.g. Incline Bench"
        autoComplete="off"
        enterKeyHint="done"
      />

      <SectionLabel>Category</SectionLabel>
      <div className="mb-6 grid grid-cols-3 gap-2">
        {categories.map((cat) => (
          <Choice key={cat} selected={category === cat} onClick={() => setCategory(cat)}>
            {cat}
          </Choice>
        ))}
      </div>

      <SectionLabel>Weight increment (lbs)</SectionLabel>
      <div className="mb-8 grid grid-cols-3 gap-2">
        {increments.map((inc) => (
          <Choice key={inc} selected={increment === inc} onClick={() => setIncrement(inc)}>
            +{inc}
          </Choice>
        ))}
      </div>

      <ErrorBanner message={error} />

      <div className="mt-auto">
        <Button onClick={handleSave} disabled={!name.trim() || saving || !changed}>
          {saving ? 'Saving…' : editing ? (changed ? 'Save changes' : 'No changes yet') : 'Save exercise'}
        </Button>
        {editing && onRemove && (
          <RemoveControl
            label={`Remove ${initial.name}`}
            explanation="It's taken out of every workout and hidden from your list. Its logged sets and progress graph are kept: add an exercise with the same name to bring it back."
            onRemove={onRemove}
          />
        )}
      </div>
    </Screen>
  )
}
