import { useState } from 'react'
import { Screen, BackButton, Title, SectionLabel, Choice, TextInput, Button, ErrorBanner } from '../components/ui.jsx'

const CATEGORIES = ['Push', 'Pull', 'Legs']
const INCREMENTS = [2.5, 5, 10]

export default function NewExerciseScreen({ onSave, onBack }) {
  const [name, setName] = useState('')
  const [category, setCategory] = useState('Push')
  const [increment, setIncrement] = useState(5)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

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
      <Title>New exercise</Title>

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
        {CATEGORIES.map((cat) => (
          <Choice key={cat} selected={category === cat} onClick={() => setCategory(cat)}>
            {cat}
          </Choice>
        ))}
      </div>

      <SectionLabel>Weight increment (lbs)</SectionLabel>
      <div className="mb-8 grid grid-cols-3 gap-2">
        {INCREMENTS.map((inc) => (
          <Choice key={inc} selected={increment === inc} onClick={() => setIncrement(inc)}>
            +{inc}
          </Choice>
        ))}
      </div>

      <ErrorBanner message={error} />

      <Button className="mt-auto" onClick={handleSave} disabled={!name.trim() || saving}>
        {saving ? 'Saving…' : 'Save exercise'}
      </Button>
    </Screen>
  )
}
