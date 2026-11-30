// Full-screen states: the first-load splash, offline, and "can't reach the server".
// The Splash markup matches the static splash in index.html, so the switch from
// the pre-JS splash to React is seamless.
import { Mark, CloudOffIcon, AlertIcon } from './icons.jsx'
import { Button } from './ui.jsx'

function Centered({ children, label }) {
  return (
    <main
      aria-label={label}
      className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center px-8 pb-[env(safe-area-inset-bottom)] text-center"
    >
      {children}
    </main>
  )
}

export function Splash({ slow }) {
  return (
    <Centered label="Loading Max Lifts">
      <Mark className="h-16 w-auto" />
      <p className="mt-5 text-xl font-bold tracking-[0.22em] uppercase text-charcoal">Max Lifts</p>
      <div role="status" aria-live="polite" className="mt-6 min-h-6">
        {slow ? (
          <p className="text-sm font-semibold text-charcoal animate-fade-in">Waking up the server…</p>
        ) : (
          <span className="sr-only">Loading…</span>
        )}
      </div>
    </Centered>
  )
}

export function OfflineScreen({ onRetry }) {
  return (
    <Centered label="Offline">
      <CloudOffIcon className="size-14 text-charcoal" />
      <h1 className="mt-5 text-2xl font-bold text-charcoal">You're offline</h1>
      <p className="mt-3 text-base leading-relaxed text-charcoal">
        Nothing gets logged without a connection, so a set is never half-saved.
        Your workout in progress is safe on this phone.
      </p>
      <Button className="mt-8" onClick={onRetry}>Try again</Button>
    </Centered>
  )
}

export function ServerErrorScreen({ message, onRetry }) {
  return (
    <Centered label="Server unavailable">
      <AlertIcon className="size-14 text-charcoal" />
      <h1 className="mt-5 text-2xl font-bold text-charcoal">Can't reach the server</h1>
      <p className="mt-3 text-base leading-relaxed text-charcoal">
        {message && `${message} `}Check your connection. If the server is restarting, it can take a minute.
      </p>
      <p className="mt-2 text-sm font-semibold text-charcoal">Retrying automatically…</p>
      <Button className="mt-8" onClick={onRetry}>Try again</Button>
    </Centered>
  )
}
