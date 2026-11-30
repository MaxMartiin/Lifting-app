import { Screen, Button } from '../components/ui.jsx'
import { Mark } from '../components/icons.jsx'

export default function DoneScreen({ onBack }) {
  return (
    <Screen className="items-center justify-center text-center">
      <Mark className="mb-6 h-16 w-auto" />
      <h1 className="mb-2 text-[2rem] font-bold tracking-tight text-charcoal">Workout done</h1>
      <p className="mb-10 text-base text-charcoal">Nice work. See you next session.</p>
      <Button onClick={onBack}>Back to workouts</Button>
    </Screen>
  )
}
