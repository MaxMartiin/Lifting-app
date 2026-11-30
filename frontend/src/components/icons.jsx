import { MARK_SHAPES, MARK_VIEWBOX } from '../brand/mark.js'

const TONE_CLASS = { slate: 'fill-slate', charcoal: 'fill-charcoal' }

export function Mark({ className = 'h-10 w-auto', title }) {
  return (
    <svg
      viewBox={MARK_VIEWBOX}
      className={className}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {MARK_SHAPES.map((s, i) => (
        <rect key={i} x={s.x} y={s.y} width={s.w} height={s.h} rx={s.r} className={TONE_CLASS[s.tone]} />
      ))}
    </svg>
  )
}

function Icon({ children, className = 'size-5' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

export const CheckIcon = (p) => <Icon {...p}><path d="M5 12.5l4.5 4.5L19 7.5" /></Icon>
export const ArrowLeftIcon = (p) => <Icon {...p}><path d="M15 5l-7 7 7 7" /></Icon>
export const PlusIcon = (p) => <Icon {...p}><path d="M12 5v14M5 12h14" /></Icon>
export const PencilIcon = (p) => <Icon {...p}><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" /></Icon>
export const ChartIcon =(p) => <Icon {...p}><path d="M4 19h16M5 15l4.5-5 3.5 3 6-7" /></Icon>
export const XIcon =(p) => <Icon {...p}><path d="M6 6l12 12M18 6L6 18" /></Icon>
export const MinusIcon =(p) => <Icon {...p}><path d="M5 12h14" /></Icon>
export const ChevronRightIcon = (p) => <Icon {...p}><path d="M9 5l7 7-7 7" /></Icon>
export const DotIcon = (p) => <Icon {...p}><circle cx="12" cy="12" r="4" fill="currentColor" stroke="none" /></Icon>
export const AlertIcon = (p) => (
  <Icon {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7.5v5.5M12 16.5v.01" />
  </Icon>
)
export const CloudOffIcon = (p) => (
  <Icon {...p}>
    <path d="M3 3l18 18" />
    <path d="M8.5 6.6A6 6 0 0 1 17.7 10H18a4 4 0 0 1 2.4 7.2" />
    <path d="M17 18H7a5 5 0 0 1-1.6-9.7" />
  </Icon>
)
