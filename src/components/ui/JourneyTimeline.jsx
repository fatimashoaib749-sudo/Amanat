import { CircleDot } from 'lucide-react'
import { STATUSES, TONES } from '../../design/status.js'
import { shortHash } from '../../lib/format.js'

function humanise(value) {
  return String(value ?? '')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/^./, (c) => c.toUpperCase())
}

function displayAt(at) {
  if (!at || typeof at !== 'string') return null
  const time = Date.parse(at)
  return Number.isFinite(time) ? `${new Date(time).toISOString().slice(0, 19).replace('T', ' ')} UTC` : null
}

export default function JourneyTimeline({ steps = [] }) {
  return (
    <ol className="relative flex flex-col">
      {steps.map((step, i) => {
        const known = STATUSES[step.status]
        const status = known ?? { label: humanise(step.status) || 'Recorded', tone: 'ink', Icon: CircleDot }
        const [fg] = TONES[status.tone] ?? TONES.ink
        const Icon = status.Icon ?? CircleDot
        const recorded = step.done === true
        const sourceLabel = recorded ? 'Contract event' : 'Not recorded yet'
        const at = displayAt(step.at)
        const last = i === steps.length - 1
        const nextDone = steps[i + 1]?.done === true

        return (
          <li key={`${step.title ?? 'step'}-${i}`} className="relative grid grid-cols-[2.5rem_1fr] gap-x-4 pb-7 last:pb-0">
            {!last && (
              <span
                aria-hidden="true"
                className={`absolute top-10 bottom-0 left-[1.25rem] w-0 -translate-x-1/2 border-l-2 ${
                  recorded && nextDone ? 'border-thread' : 'border-dashed border-line-strong'
                }`}
              />
            )}

            <span
              aria-hidden="true"
              className="relative z-10 flex size-10 items-center justify-center rounded-[var(--radius-seal)]"
              style={
                recorded
                  ? { background: 'var(--paper-raised)', border: `2px solid ${fg}`, color: fg }
                  : { background: 'var(--paper)', border: '2px dashed var(--line-strong)', color: 'var(--ink-3)' }
              }
            >
              <Icon className="size-[18px]" strokeWidth={2} />
            </span>

            <div className="flex flex-col gap-1.5 pt-1.5">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h4 className="font-semibold text-ink">{step.title ?? 'Not recorded yet'}</h4>
                {at && <span className="text-xs text-ink-3 tabular-nums">{at}</span>}
              </div>
              {step.detail && <p className="max-w-prose text-sm text-ink-2">{step.detail}</p>}
              <div className="flex flex-wrap items-center gap-2">
                <span className={`text-xs font-medium uppercase tracking-wider ${recorded ? 'text-thread-text' : 'text-ink-3'}`}>
                  {sourceLabel}
                </span>
                {recorded && (
                  <span className="inline-flex items-center gap-1 rounded-[var(--radius-seal)] border border-line bg-paper-sunken px-2 py-0.5 text-xs font-medium" style={{ color: fg }}>
                    <Icon className="size-3.5" aria-hidden="true" />
                    {status.label}
                  </span>
                )}
                {recorded && step.chain?.simulated === true && (
                  <span className="rounded-[var(--radius-seal)] border border-line-strong px-1.5 py-0.5 text-[0.6875rem] font-semibold uppercase tracking-wider text-ink-3">
                    Simulated
                  </span>
                )}
                {recorded && step.hash && (
                  <code className="font-mono text-[0.75rem] text-ink-3" title={step.hash}>
                    {shortHash(step.hash, 10, 8)}
                  </code>
                )}
              </div>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
