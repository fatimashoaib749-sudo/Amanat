import { STATUSES, SOURCES, TONES } from '../../design/status.js'

/**
 * A status chip whose SHAPE encodes where the truth comes from
 * (on chain / submitted / reviewed by a person), so meaning never
 * depends on colour alone.
 */
export default function StatusBadge({ status, showSource = false, size = 'md' }) {
  const s = STATUSES[status]
  if (!s) return null
  const [fg, bg] = TONES[s.tone]
  const { Icon } = s

  const shape = {
    chain: { background: bg, border: `1.5px solid ${fg}` },
    problem: { background: bg, border: `1.5px solid ${fg}` },
    evidence: { background: 'transparent', border: `1.5px dashed ${fg}` },
    attested: { background: 'transparent', border: `3px double ${fg}` },
    neutral: { background: 'transparent', border: `1px solid var(--line-strong)` },
    proposed: { background: 'transparent', border: `1.5px dashed var(--line-strong)`, fontStyle: 'italic' },
  }[s.source]

  const pad = size === 'sm' ? 'px-2 py-0.5 text-xs gap-1' : 'px-2.5 py-1 text-sm gap-1.5'

  return (
    <span
      // With a source label the badge may wrap onto two lines rather than overflow narrow cards.
      className={`inline-flex max-w-full items-center rounded-[var(--radius-seal)] font-medium leading-tight ${showSource ? 'flex-wrap gap-y-0.5' : 'whitespace-nowrap'} ${pad}`}
      style={{ color: fg, ...shape }}
      title={`${SOURCES[s.source].label}: ${s.plain}`}
    >
      <Icon className={size === 'sm' ? 'size-3.5' : 'size-4'} aria-hidden="true" strokeWidth={2} />
      <span className="whitespace-nowrap">{s.label}</span>
      {showSource && (
        <span className="ml-1 border-l border-current/30 pl-1.5 text-[0.75em] font-normal whitespace-nowrap uppercase tracking-wider opacity-80">
          {SOURCES[s.source].label}
        </span>
      )}
    </span>
  )
}
