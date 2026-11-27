import { motion, useReducedMotion } from 'motion/react'
import { STATUSES, SOURCES, TONES } from '../../design/status.js'
import StatusBadge from './StatusBadge.jsx'
import HashChip from './HashChip.jsx'

/**
 * The "thread": a donation's journey as one continuous line.
 * Steps that have happened draw a solid thread; steps that have not
 * happened yet show a dashed, unfilled path so the future is never
 * presented as fact.
 *
 * step = { status, title, detail?, at?, hash?, sample?, done: boolean }
 */
export default function JourneyTimeline({ steps }) {
  const reduce = useReducedMotion()

  return (
    <ol className="relative flex flex-col">
      {steps.map((step, i) => {
        const s = STATUSES[step.status]
        const [fg] = TONES[s.tone]
        const last = i === steps.length - 1
        const nextDone = steps[i + 1]?.done
        const { Icon } = s

        return (
          <li key={i} className="relative grid grid-cols-[2.5rem_1fr] gap-x-4 pb-7 last:pb-0">
            {/* connector to the next step */}
            {!last && (
              <span aria-hidden="true" className="absolute top-10 bottom-0 left-[1.25rem] w-0 -translate-x-1/2">
                {step.done && nextDone ? (
                  <motion.span
                    className="absolute inset-0 w-[3px] -translate-x-1/2 bg-thread"
                    style={{ originY: 0 }}
                    initial={reduce ? false : { scaleY: 0 }}
                    whileInView={{ scaleY: 1 }}
                    viewport={{ once: true, margin: '-40px' }}
                    transition={{ duration: 0.5, delay: i * 0.12, ease: 'easeOut' }}
                  />
                ) : (
                  <span className="absolute inset-0 -translate-x-1/2 border-l-2 border-dashed border-line-strong" />
                )}
              </span>
            )}

            {/* node */}
            <span
              aria-hidden="true"
              className="relative z-10 flex size-10 items-center justify-center rounded-[var(--radius-seal)]"
              style={
                step.done
                  ? { background: 'var(--paper-raised)', border: `2px solid ${fg}`, color: fg }
                  : { background: 'var(--paper)', border: '2px dashed var(--line-strong)', color: 'var(--ink-3)' }
              }
            >
              <Icon className="size-[18px]" strokeWidth={2} />
            </span>

            {/* content */}
            <div className={`flex flex-col gap-1.5 pt-1.5 ${step.done ? '' : 'opacity-75'}`}>
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h4 className="font-semibold text-ink">{step.title}</h4>
                {step.at && <span className="text-xs text-ink-3 tabular-nums">{step.at}</span>}
                {!step.done && <span className="text-xs font-medium uppercase tracking-wider text-ink-3">Not yet</span>}
              </div>
              {step.detail && <p className="max-w-prose text-sm text-ink-2">{step.detail}</p>}
              <div className="flex flex-wrap items-center gap-2">
                {step.done && <StatusBadge status={step.status} size="sm" />}
                <span className="text-xs text-ink-3">{SOURCES[s.source].label}</span>
                {step.hash && <HashChip value={step.hash} sample={step.sample} />}
              </div>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
