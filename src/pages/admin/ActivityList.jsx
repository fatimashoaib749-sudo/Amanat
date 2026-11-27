import { SOURCES } from '../../design/status.js'
import HashChip from '../../components/ui/HashChip.jsx'

const DOT = {
  chain: 'bg-seal',
  evidence: 'border border-dashed border-evidence',
  attested: 'border-[3px] border-double border-attested',
  problem: 'bg-alert',
  neutral: 'border border-line-strong',
}

/** Activity feed. The marker shape matches the status language (chain / submitted / reviewed). */
export default function ActivityList({ events }) {
  return (
    <ol className="flex flex-col divide-y divide-line">
      {events.map((e, i) => (
        <li key={i} className="grid grid-cols-[1rem_1fr] gap-x-3 py-3 first:pt-0 last:pb-0 sm:grid-cols-[1rem_9rem_1fr]">
          <span className={`mt-1.5 size-3 rounded-sm ${DOT[e.source]}`} title={SOURCES[e.source].label} aria-hidden="true" />
          <span className="text-xs text-ink-3 tabular-nums max-sm:col-start-2">{e.at}</span>
          <div className="flex flex-col gap-1 max-sm:col-start-2">
            <span className="text-sm text-ink"><strong className="font-semibold">{e.kind}</strong> · {e.who}</span>
            <span className="flex flex-wrap items-center gap-2 text-xs text-ink-3">
              {SOURCES[e.source].label}
              {e.tx && <HashChip value={e.tx} sample />}
            </span>
          </div>
        </li>
      ))}
    </ol>
  )
}
