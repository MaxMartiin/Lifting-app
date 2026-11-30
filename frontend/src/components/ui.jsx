// Shared building blocks. Palette tokens only: ivory, charcoal, mist, slate.
// Contrast rules: ivory-on-slate is only ever bold; charcoal is never on slate; mist is never text.
import { AlertIcon, ArrowLeftIcon, CheckIcon } from './icons.jsx'

export function Screen({ children, className = '' }) {
  return (
    <main
      className={`mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pt-[max(env(safe-area-inset-top),1.75rem)] pb-[calc(env(safe-area-inset-bottom)+2rem)] animate-screen-in ${className}`}
    >
      {children}
    </main>
  )
}

export function BackButton({ onClick, label = 'Back' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="-ml-2 mb-4 inline-flex min-h-12 items-center gap-1 self-start rounded-xl px-2 font-semibold text-charcoal transition active:scale-95"
    >
      <ArrowLeftIcon className="size-5" />
      {label}
    </button>
  )
}

export function Eyebrow({ children }) {
  return <p className="mb-1 text-xs font-bold uppercase tracking-[0.18em] text-charcoal">{children}</p>
}

export function Title({ children }) {
  return <h1 className="mb-6 text-[2rem] leading-tight font-bold tracking-tight text-charcoal">{children}</h1>
}

export function SectionLabel({ children, id }) {
  return (
    <h2 id={id} className="mb-2 text-xs font-bold uppercase tracking-[0.14em] text-charcoal">
      {children}
    </h2>
  )
}

const BUTTON_BASE =
  'inline-flex w-full items-center justify-center gap-2 rounded-2xl px-6 transition duration-150 active:scale-[0.98] disabled:active:scale-100'

const BUTTON_VARIANTS = {
  // ivory on slate: always bold, always large
  primary: 'min-h-14 bg-slate text-lg font-bold text-ivory disabled:opacity-40',
  secondary: 'min-h-14 border-2 border-mist bg-ivory text-base font-semibold text-charcoal',
  dashed: 'min-h-14 border-2 border-dashed border-mist bg-ivory text-base font-semibold text-charcoal',
}

export function Button({ variant = 'primary', className = '', type = 'button', ...props }) {
  return <button type={type} className={`${BUTTON_BASE} ${BUTTON_VARIANTS[variant]} ${className}`} {...props} />
}

/** Toggle chip: the selected state gets fill + check icon + aria-pressed, never colour alone. */
export function Choice({ selected, children, className = '', ...props }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={`inline-flex min-h-12 items-center justify-center gap-1.5 rounded-xl border-2 px-3 text-base font-bold transition duration-150 active:scale-95 ${
        selected ? 'border-slate bg-slate text-ivory' : 'border-mist bg-ivory text-charcoal'
      } ${className}`}
      {...props}
    >
      {selected && <CheckIcon className="size-4" />}
      {children}
    </button>
  )
}

export function Card({ children, className = '' }) {
  return <div className={`rounded-2xl border-2 border-mist bg-ivory ${className}`}>{children}</div>
}

export function TextInput({ id, label, ...props }) {
  return (
    <div className="mb-6">
      <label htmlFor={id} className="mb-2 block text-xs font-bold uppercase tracking-[0.14em] text-charcoal">
        {label}
      </label>
      <input
        id={id}
        type="text"
        className="min-h-14 w-full rounded-xl border-2 border-mist bg-ivory px-4 text-base text-charcoal outline-none transition placeholder:text-charcoal/60 focus:border-slate"
        {...props}
      />
    </div>
  )
}

/** Inline error with an icon. Charcoal text on ivory; the slate border is decoration only. */
export function ErrorBanner({ message, onRetry, retryLabel = 'Try again', onDismiss }) {
  if (!message) return null
  return (
    <div
      role="alert"
      className="mb-4 flex items-start gap-3 rounded-2xl border-2 border-slate bg-ivory p-4 text-charcoal animate-fade-in"
    >
      <AlertIcon className="mt-0.5 size-5 shrink-0" />
      <p className="flex-1 text-sm font-semibold leading-snug">{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="-my-2 min-h-10 shrink-0 rounded-lg px-2 text-sm font-bold underline underline-offset-4">
          {retryLabel}
        </button>
      )}
      {onDismiss && (
        <button type="button" onClick={onDismiss} aria-label="Dismiss" className="-my-2 -mr-1 min-h-10 min-w-10 shrink-0 rounded-lg text-lg font-bold">
          ×
        </button>
      )}
    </div>
  )
}
