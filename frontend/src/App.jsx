import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from './lib/api.js'
import { useOnline } from './lib/useOnline.js'
import { Splash, OfflineScreen, ServerErrorScreen } from './components/StatusScreens.jsx'
import TemplateListScreen from './screens/TemplateListScreen.jsx'
import WorkoutScreen, { WorkoutSkeleton } from './screens/WorkoutScreen.jsx'
import DoneScreen from './screens/DoneScreen.jsx'
import ManageExercisesScreen from './screens/ManageExercisesScreen.jsx'
import ExerciseFormScreen from './screens/ExerciseFormScreen.jsx'
import TemplateFormScreen from './screens/TemplateFormScreen.jsx'
import LiftDetailScreen from './screens/LiftDetailScreen.jsx'

const STORAGE_KEY = 'lifting_session'
const SLOW_MS = 3000 // after this long, the splash says "Waking up the server…"
const AUTO_RETRY_MS = 5000 // retry interval while the first load is failing

/** The in-progress workout from localStorage, read once on startup. */
function readSavedSession() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY))
    if (data?.sessionId && data?.workout?.exercises?.length) return data
  } catch {
    // corrupted entry: fall through and clear it
  }
  localStorage.removeItem(STORAGE_KEY)
  return null
}

function App() {
  const online = useOnline()
  const [saved] = useState(readSavedSession)

  const [screen, setScreen] = useState(saved ? 'workout' : 'templates')
  const [templates, setTemplates] = useState(null) // null = loading
  const [exercises, setExercises] = useState(null) // null = loading
  const [sessionId, setSessionId] = useState(saved?.sessionId ?? null)
  const [workout, setWorkout] = useState(saved?.workout ?? null)
  const [currentExerciseId, setCurrentExerciseId] = useState(saved?.currentExerciseId ?? null)
  const [todaysSets, setTodaysSets] = useState(saved?.todaysSets ?? [])
  const [boot, setBoot] = useState({ status: 'loading', slow: false, error: null })
  const [notice, setNotice] = useState(null) // error banner text on list screens
  const [info, setInfo] = useState(null) // confirmation banner text on list screens
  const [editingTemplate, setEditingTemplate] = useState(null)
  const [lift, setLift] = useState(null) // { id, name, from } for the progress page

  // ---- First load: templates + exercises, behind the splash -------------------------------
  const [bootAttempt, setBootAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    const slowTimer = setTimeout(() => {
      if (!cancelled) setBoot((b) => (b.status === 'loading' ? { ...b, slow: true } : b))
    }, SLOW_MS)

    Promise.all([api('/templates'), api('/exercises')])
      .then(([t, e]) => {
        if (cancelled) return
        setTemplates(t)
        setExercises(e)
        setBoot({ status: 'ready', slow: false, error: null })
      })
      .catch((error) => {
        if (!cancelled) setBoot({ status: 'error', slow: false, error })
      })
      .finally(() => clearTimeout(slowTimer))

    return () => {
      cancelled = true
      clearTimeout(slowTimer)
    }
  }, [bootAttempt])

  const retryBootstrap = useCallback(() => {
    setBoot({ status: 'loading', slow: false, error: null })
    setBootAttempt((n) => n + 1)
  }, [])

  // While the first load is failing, retry quietly every few seconds. navigator.onLine can
  // stay true with no real connection (dead Wi-Fi, captive portal), so the "online" event
  // alone isn't enough. The error screen stays up until a retry succeeds.
  useEffect(() => {
    if (boot.status !== 'error') return
    const t = setTimeout(() => setBootAttempt((n) => n + 1), AUTO_RETRY_MS)
    return () => clearTimeout(t)
  }, [boot])

  // When the connection comes back after a failed first load, retry automatically.
  const bootStatus = useRef(boot.status)
  useEffect(() => {
    bootStatus.current = boot.status
  }, [boot.status])
  useEffect(() => {
    const onOnline = () => {
      if (bootStatus.current === 'error') retryBootstrap()
    }
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
  }, [retryBootstrap])

  // ---- Keep the in-progress workout on the phone ------------------------------------------
  useEffect(() => {
    if (sessionId && workout) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ sessionId, workout, currentExerciseId, todaysSets }))
    }
  }, [sessionId, workout, currentExerciseId, todaysSets])

  // ---- Actions ------------------------------------------------------------------------------
  async function startWorkout(templateId) {
    setNotice(null)
    setSessionId(null)
    setWorkout(null)
    setCurrentExerciseId(null)
    setTodaysSets([])
    setScreen('workout') // shows the workout skeleton while we load
    try {
      const { session_id } = await api('/sessions', { method: 'POST', body: { template_id: templateId } })
      const data = await api(`/templates/${templateId}/workout?session_id=${session_id}`)
      if (!data.exercises?.length) throw new Error('This workout has no exercises.')
      setSessionId(session_id)
      setWorkout(data)
      setCurrentExerciseId(data.exercises[0].exercise_id)
    } catch (err) {
      setScreen('templates')
      setNotice(`Couldn't start the workout. ${err.message}`)
    }
  }

  /**
   * Saves a set. Throws if the set was NOT saved (the caller shows the error, nothing is recorded locally).
   * Returns a warning string if the set saved but the next recommendation couldn't be fetched.
   */
  async function logSet(exerciseId, weight, reps) {
    const saved = await api('/sets', { method: 'POST', body: { session_id: sessionId, exercise_id: exerciseId, weight, reps } })
    setTodaysSets((prev) => [...prev, { id: saved.id, exerciseId, weight, reps }])
    return (await refreshRecommendation(exerciseId))
      ? null
      : "Set saved. Couldn't refresh the suggested weight, so adjust it by hand."
  }

  /** Deletes a logged set. Throws if the server didn't delete it, in which case nothing changes locally. */
  async function removeSet(set) {
    await api(`/sets/${set.id}`, { method: 'DELETE' })
    setTodaysSets((prev) => prev.filter((s) => s.id !== set.id))
    return (await refreshRecommendation(set.exerciseId))
      ? null
      : "Set removed. Couldn't refresh the suggested weight, so adjust it by hand."
  }

  /** Returns true if the recommendation was refreshed. */
  async function refreshRecommendation(exerciseId) {
    try {
      const rec = await api(`/recommend/${exerciseId}?session_id=${sessionId}`)
      setWorkout((prev) => ({
        ...prev,
        exercises: prev.exercises.map((ex) => (ex.exercise_id === exerciseId ? { ...ex, recommendation: rec } : ex)),
      }))
      return true
    } catch {
      return false
    }
  }

  function finishWorkout() {
    localStorage.removeItem(STORAGE_KEY)
    setScreen('done')
  }

  function reset() {
    localStorage.removeItem(STORAGE_KEY)
    setScreen('templates')
    setSessionId(null)
    setWorkout(null)
    setCurrentExerciseId(null)
    setTodaysSets([])
  }

  async function reload(path, setter, previous, what) {
    setter(null) // skeleton while refetching
    try {
      setter(await api(path))
    } catch (err) {
      setter(previous)
      setNotice(`Saved, but couldn't refresh ${what}. ${err.message}`)
    }
  }

  // Throws on failure so the form can show the error and keep what was typed.
  async function saveTemplate(name, exerciseIds) {
    await api('/templates', { method: 'POST', body: { name, exercise_ids: exerciseIds } })
    setNotice(null)
    setScreen('templates')
    reload('/templates', setTemplates, templates, 'workouts')
  }

  async function saveExercise(name, category, increment) {
    await api('/exercises', { method: 'POST', body: { name, category, increment } })
    setNotice(null)
    setScreen('manageExercises')
    reload('/exercises', setExercises, exercises, 'exercises')
  }

  // ---- Edit / remove workouts and exercises (throw on failure so the form shows the error) ----
  async function updateTemplate(id, name, exerciseIds) {
    await api(`/templates/${id}`, { method: 'PUT', body: { name, exercise_ids: exerciseIds } })
    go('templates')
    reload('/templates', setTemplates, templates, 'workouts')
  }

  async function removeTemplate(template) {
    const r = await api(`/templates/${template.template_id}`, { method: 'DELETE' })
    go('templates')
    setInfo(
      r.result === 'archived'
        ? `Removed ${template.name}. Its logged sessions are kept.`
        : `Removed ${template.name}.`,
    )
    reload('/templates', setTemplates, templates, 'workouts')
  }

  async function updateExercise(id, fields) {
    const saved = await api(`/exercises/${id}`, { method: 'PATCH', body: fields })
    setLift((l) => (l && l.id === id ? { ...l, name: saved.name } : l))
    go('lift')
    // Names also appear inside workouts, so refresh both lists.
    reload('/exercises', setExercises, exercises, 'exercises')
    reload('/templates', setTemplates, templates, 'workouts')
  }

  async function removeExercise(exercise) {
    const r = await api(`/exercises/${exercise.id}`, { method: 'DELETE' })
    go('manageExercises')
    const from = r.removed_from_workouts
      ? ` Taken out of ${r.removed_from_workouts} ${r.removed_from_workouts === 1 ? 'workout' : 'workouts'}.`
      : ''
    setInfo(
      r.result === 'archived'
        ? `Removed ${exercise.name}. Its logged sets and progress are kept: add it again with the same name to bring it back.${from}`
        : `Removed ${exercise.name}.${from}`,
    )
    reload('/exercises', setExercises, exercises, 'exercises')
    reload('/templates', setTemplates, templates, 'workouts')
  }

  function go(next) {
    setNotice(null)
    setInfo(null)
    setScreen(next)
  }

  /** Opens a lift's progress page; Back returns to the screen it was opened from. */
  function openLift(id, name, from) {
    setLift({ id, name, from })
    go('lift')
  }

  // ---- Render -----------------------------------------------------------------------------
  if (!online) return <OfflineScreen onRetry={() => navigator.onLine && retryBootstrap()} />
  if (boot.status === 'loading') return <Splash slow={boot.slow} />
  if (boot.status === 'error') {
    return boot.error?.kind === 'offline' ? (
      <OfflineScreen onRetry={retryBootstrap} />
    ) : (
      <ServerErrorScreen
        message={boot.error?.kind === 'http' ? boot.error.message : null}
        onRetry={retryBootstrap}
      />
    )
  }

  const liftExercise = lift && exercises?.find((e) => e.id === lift.id)

  if (screen === 'lift' && lift) {
    return (
      <LiftDetailScreen
        key={lift.id}
        exerciseId={lift.id}
        name={lift.name}
        backLabel={lift.from === 'workout' ? 'Back to workout' : 'Back'}
        onBack={() => go(lift.from)}
        onEdit={liftExercise ? () => go('editExercise') : null}
      />
    )
  }

  if (screen === 'editExercise' && liftExercise) {
    return (
      <ExerciseFormScreen
        key={liftExercise.id}
        initial={liftExercise}
        onSave={(name, category, increment) => updateExercise(liftExercise.id, { name, category, increment })}
        onRemove={() => removeExercise(liftExercise)}
        onBack={() => go('lift')}
      />
    )
  }

  if (screen === 'editTemplate' && editingTemplate) {
    return (
      <TemplateFormScreen
        key={editingTemplate.template_id}
        initial={editingTemplate}
        exercises={exercises}
        onSave={(name, ids) => updateTemplate(editingTemplate.template_id, name, ids)}
        onRemove={() => removeTemplate(editingTemplate)}
        onBack={() => go('templates')}
      />
    )
  }

  if (screen === 'workout') {
    if (!workout) return <WorkoutSkeleton />
    const activeId = currentExerciseId ?? workout.exercises[0].exercise_id
    const exercise = workout.exercises.find((e) => e.exercise_id === activeId) ?? workout.exercises[0]
    const completedIds = [...new Set(todaysSets.map((s) => s.exerciseId))]
    return (
      <WorkoutScreen
        templateName={workout.template_name}
        exercise={exercise}
        allExercises={workout.exercises}
        setsToday={todaysSets.filter((s) => s.exerciseId === exercise.exercise_id)}
        completedIds={completedIds}
        onLogSet={(w, r) => logSet(exercise.exercise_id, w, r)}
        onRemoveSet={removeSet}
        onOpenProgress={() => openLift(exercise.exercise_id, exercise.name, 'workout')}
        onSelectExercise={setCurrentExerciseId}
        onFinishWorkout={finishWorkout}
        onEndWorkout={todaysSets.length > 0 ? finishWorkout : reset}
        totalSets={todaysSets.length}
        allDone={workout.exercises.every((e) => completedIds.includes(e.exercise_id))}
      />
    )
  }

  if (screen === 'done') return <DoneScreen onBack={reset} />

  if (screen === 'newTemplate') {
    return <TemplateFormScreen exercises={exercises} onSave={saveTemplate} onBack={() => go('templates')} />
  }

  if (screen === 'manageExercises') {
    return (
      <ManageExercisesScreen
        exercises={exercises}
        onNew={() => go('newExercise')}
        onOpen={(ex) => openLift(ex.id, ex.name, 'manageExercises')}
        onBack={() => go('templates')}
        notice={notice}
        onDismissNotice={() => setNotice(null)}
        info={info}
        onDismissInfo={() => setInfo(null)}
      />
    )
  }

  if (screen === 'newExercise') {
    return <ExerciseFormScreen onSave={saveExercise} onBack={() => go('manageExercises')} />
  }

  return (
    <TemplateListScreen
      templates={templates}
      onSelect={startWorkout}
      onEdit={(t) => {
        setEditingTemplate(t)
        go('editTemplate')
      }}
      onNew={() => go('newTemplate')}
      onManageExercises={() => go('manageExercises')}
      notice={notice}
      onDismissNotice={() => setNotice(null)}
      info={info}
      onDismissInfo={() => setInfo(null)}
    />
  )
}

export default App
