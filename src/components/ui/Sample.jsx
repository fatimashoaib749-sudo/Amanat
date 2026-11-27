import { FlaskConical } from 'lucide-react'

/** Inline tag on any value that is simulated. */
export function SampleTag({ label = 'Sample' }) {
  return (
    <span
      className="inline-flex items-center gap-1 rounded-sm border border-dashed border-line-strong px-1.5 py-px font-mono text-[0.6875rem] uppercase tracking-wider text-ink-3"
      title="Simulated for development. Not a real transaction, organisation or figure."
    >
      <FlaskConical className="size-3" aria-hidden="true" />
      {label}
    </span>
  )
}

/** Page-level notice. Shown wherever sample data appears. */
export function SampleBanner({ children }) {
  return (
    <div
      role="note"
      className="flex items-start gap-3 border-y border-dashed border-line-strong bg-paper-sunken px-4 py-2.5 text-sm text-ink-2"
    >
      <FlaskConical className="mt-0.5 size-4 shrink-0 text-thread-text" aria-hidden="true" />
      <p>
        <strong className="font-semibold text-ink">Sample data.</strong>{' '}
        {children ??
          'Amanat’s smart contract is not deployed yet. Every transaction, organisation and amount on this page is simulated and is not real blockchain activity.'}
      </p>
    </div>
  )
}
