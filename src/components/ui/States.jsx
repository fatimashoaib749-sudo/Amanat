import { Inbox, TriangleAlert, RotateCcw } from 'lucide-react'
import Button from './Button.jsx'

/** `level` sets the heading level: use 1 when the empty state is the whole page (e.g. "not found"). */
export function EmptyState({ Icon = Inbox, title, children, action, level = 3 }) {
  const Heading = `h${level}`
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-line-strong px-6 py-10 text-center">
      <Icon className="size-8 text-ink-3" aria-hidden="true" strokeWidth={1.5} />
      <Heading className="font-display text-xl text-ink">{title}</Heading>
      {children && <p className="max-w-sm text-sm text-ink-2">{children}</p>}
      {action}
    </div>
  )
}

export function LoadingState({ rows = 3, label = 'Loading' }) {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-3">
      <span className="sr-only">{label}…</span>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3">
          <div className="size-10 shrink-0 animate-pulse rounded-[var(--radius-seal)] bg-paper-sunken" />
          <div className="flex flex-1 flex-col gap-2">
            <div className="h-3 w-2/5 animate-pulse rounded bg-paper-sunken" />
            <div className="h-3 w-4/5 animate-pulse rounded bg-paper-sunken" />
          </div>
        </div>
      ))}
    </div>
  )
}

export function ErrorState({ title = 'Something went wrong', children, onRetry }) {
  return (
    <div role="alert" className="flex items-start gap-3 rounded-lg border border-alert bg-alert-soft px-4 py-4">
      <TriangleAlert className="mt-0.5 size-5 shrink-0 text-alert" aria-hidden="true" />
      <div className="flex flex-col gap-2">
        <h3 className="font-semibold text-ink">{title}</h3>
        {children && <p className="text-sm text-ink-2">{children}</p>}
        {onRetry && (
          <Button variant="secondary" size="sm" onClick={onRetry} className="self-start">
            <RotateCcw className="size-3.5" aria-hidden="true" /> Try again
          </Button>
        )}
      </div>
    </div>
  )
}
