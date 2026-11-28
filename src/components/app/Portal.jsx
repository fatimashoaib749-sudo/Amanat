import { useState } from 'react'
import { Info } from 'lucide-react'
import BackLink from '../ui/BackLink.jsx'
import Button from '../ui/Button.jsx'

export function PageHeader({ kicker, title, children, actions, back }) {
  return (
    <header className="mb-8 flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-3xl">
        {back && <div className="mb-3"><BackLink to={back[0]}>{back[1]}</BackLink></div>}
        {kicker && <p className="font-mono text-xs uppercase tracking-[0.18em] text-thread-text">{kicker}</p>}
        <h1 className="mt-1 font-display text-3xl leading-tight font-medium tracking-tight text-ink sm:text-4xl">{title}</h1>
        {children && <p className="mt-2 text-ink-2">{children}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  )
}

export function StatGrid({ items, cols = 4 }) {
  const c = { 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-3', 4: 'sm:grid-cols-2 lg:grid-cols-4' }[cols]
  return (
    <dl className={`grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-line bg-line ${c}`}>
      {items.map(([k, v, hint]) => (
        <div key={k} className="flex flex-col gap-1 bg-paper-raised p-5">
          <dt className="text-xs font-medium uppercase tracking-wider text-ink-3">{k}</dt>
          <dd className="font-display text-2xl text-ink tabular-nums">{v}</dd>
          {hint && <dd className="text-xs text-ink-3">{hint}</dd>}
        </div>
      ))}
    </dl>
  )
}

export function Panel({ title, children, action, className = '' }) {
  return (
    <section className={`rounded-lg border border-line bg-paper-raised ${className}`}>
      {title && (
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          <h2 className="font-semibold text-ink">{title}</h2>
          {action}
        </div>
      )}
      <div className="p-5">{children}</div>
    </section>
  )
}

export function SimulatedAction({ children, call, effect, variant = 'primary', size = 'md', disabled, disabledReason, onDone }) {
  const [shown, setShown] = useState(false)
  const message = call && effect ? `Would call ${call} — ${effect}` : call ? `Would call ${call}.` : effect || 'No data changed.'
  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        variant={variant}
        size={size}
        disabled={disabled}
        onClick={() => { setShown(true); onDone?.() }}
      >
        {children}
      </Button>
      {disabled && disabledReason && <p className="text-xs text-ink-3">{disabledReason}</p>}
      {shown && (
        <div role="status" className="flex max-w-xl gap-2.5 rounded-md border border-dashed border-line-strong bg-paper-sunken p-3 text-sm text-ink-2">
          <Info className="mt-0.5 size-4 shrink-0 text-thread-text" aria-hidden="true" />
          <p><strong className="text-ink">Simulated.</strong> {message}</p>
        </div>
      )}
    </div>
  )
}

export function Table({ caption, head, children, minWidth = '40rem' }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-line">
      <table className="w-full text-sm" style={{ minWidth }}>
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead className="bg-paper-sunken text-left text-xs uppercase tracking-wider text-ink-3">
          <tr>{head.map((h, i) => <th key={i} scope="col" className={`px-4 py-2.5 font-medium ${h.right ? 'text-right' : ''}`}>{h.label ?? h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-line bg-paper-raised">{children}</tbody>
      </table>
    </div>
  )
}
