import { shortHash } from '../../lib/format.js'
import { useCurrency } from '../../currency/currency.jsx'
import { eventLabel, formatAt } from '../../services/liveTrack.js'

const COLORS = ['var(--amanat)', 'var(--seal)', 'var(--evidence)', 'var(--thread)']
const X = [24, 274, 524, 774]
const BOX = 210
const Y = 26
const HEIGHT = 124
const MAX_RECORDS = 12

function clip(value, limit) {
  const text = String(value ?? '')
  return text.length > limit ? `${text.slice(0, limit - 1)}…` : text
}

function twoLines(value, limit = 29) {
  const words = String(value ?? '').split(/\s+/).filter(Boolean)
  const lines = []
  let current = ''
  for (const word of words) {
    const next = current ? `${current} ${word}` : word
    if (next.length <= limit) {
      current = next
    } else {
      if (lines.length >= 2) break
      lines.push(current)
      current = clip(word, limit)
    }
  }
  if (current && lines.length < 2) lines.push(current)
  return [lines[0] ?? '', lines[1] ?? '']
}

export default function DonationFlow({ stages = [], records = [], chain, campaign }) {
  const { formatMoney } = useCurrency()
  const money = campaign?.money
  const summary = money
    ? [
        ['Campaign donated', money.donated?.avax],
        ['Locked in contract', money.locked?.avax],
        ['Released to destinations', money.released?.avax],
        ['Refund pool', money.refundPool?.avax],
      ]
    : []
  const shown = records.slice(0, MAX_RECORDS)
  const description = stages.map((stage) => `${stage.title}: ${stage.done ? 'recorded on the local test chain' : 'not recorded yet'}`).join('; ')

  return (
    <section aria-labelledby="flow-h" className="rounded-lg border border-line bg-paper-raised p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="flow-h" className="font-display text-2xl text-ink">Money trail</h2>
        {chain?.simulated === true && (
          <span className="rounded-[var(--radius-seal)] border border-line-strong px-2 py-0.5 text-[0.6875rem] font-semibold uppercase tracking-wider text-ink-3">
            Simulated
          </span>
        )}
      </div>
      <p className="mt-1 text-sm text-ink-2">
        Recorded on local test chain · {campaign?.organisation?.name ?? 'contract organisation'} ·{' '}
        {campaign?.title ?? 'campaign details unavailable'}
      </p>

      <div className="mt-5 overflow-x-auto">
        <svg viewBox="0 0 1000 176" className="block w-full min-w-[46rem]" role="img" aria-labelledby="flow-title flow-desc">
          <title id="flow-title">Donation, contract, milestone and destination stages</title>
          <desc id="flow-desc">{description || 'No contract stages were returned.'}</desc>
          <defs>
            <marker id="flow-arrow-on" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0 0 L8 4 L0 8 Z" fill="var(--thread)" />
            </marker>
            <marker id="flow-arrow-off" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0 0 L8 4 L0 8 Z" fill="var(--line-strong)" />
            </marker>
          </defs>

          {stages.slice(0, -1).map((stage, i) => {
            const active = stage.done === true && stages[i + 1]?.done === true
            return (
              <line
                key={`connector-${stage.key ?? i}`}
                x1={X[i] + BOX + 4}
                x2={X[i + 1] - 4}
                y1={Y + HEIGHT / 2}
                y2={Y + HEIGHT / 2}
                stroke={active ? 'var(--thread)' : 'var(--line-strong)'}
                strokeWidth={active ? 2.5 : 1.5}
                strokeDasharray={active ? undefined : '5 4'}
                markerEnd={`url(#flow-arrow-${active ? 'on' : 'off'})`}
              />
            )
          })}

          {stages.map((stage, i) => {
            const done = stage.done === true
            const lines = twoLines(stage.detail)
            const when = done ? formatAt(stage.at) : null
            return (
              <g key={stage.key ?? i}>
                <title>{`${stage.title}: ${done ? 'recorded on the local test chain' : 'not recorded yet'}`}</title>
                <rect
                  x={X[i]}
                  y={Y}
                  width={BOX}
                  height={HEIGHT}
                  rx="10"
                  fill={done ? 'var(--paper-raised)' : 'var(--paper)'}
                  stroke={done ? COLORS[i] : 'var(--line-strong)'}
                  strokeWidth={done ? 2 : 1.5}
                  strokeDasharray={done ? undefined : '5 4'}
                />
                <circle cx={X[i] + BOX - 18} cy={Y + 18} r="4" fill={done ? COLORS[i] : 'var(--paper-sunken)'} stroke={done ? COLORS[i] : 'var(--line-strong)'} />
                <text x={X[i] + 16} y={Y + 24} className="fill-ink-3 font-mono text-[11px]">0{i + 1}</text>
                <text x={X[i] + 44} y={Y + 24} className={`text-[13px] font-semibold ${done ? 'fill-ink' : 'fill-ink-3'}`}>
                  {clip(stage.title, 24)}
                </text>
                <text x={X[i] + 16} y={Y + 49} className={`text-[12px] font-medium ${done ? 'fill-thread-text' : 'fill-ink-3'}`}>
                  {done ? 'Contract event' : 'Not recorded yet'}
                </text>
                <text x={X[i] + 16} y={Y + 72} className={`text-[11px] ${done ? 'fill-ink-2' : 'fill-ink-3'}`}>{lines[0]}</text>
                <text x={X[i] + 16} y={Y + 88} className={`text-[11px] ${done ? 'fill-ink-2' : 'fill-ink-3'}`}>{lines[1]}</text>
                {when && <text x={X[i] + 16} y={Y + 111} className="fill-ink-3 font-mono text-[10px]">{clip(when, 30)}</text>}
              </g>
            )
          })}
        </svg>
      </div>

      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-ink-2">
        <li className="inline-flex items-center gap-2">
          <span aria-hidden="true" className="size-3 rounded-[3px] border-2 border-amanat bg-paper-raised" /> Contract event recorded
        </li>
        <li className="inline-flex items-center gap-2">
          <span aria-hidden="true" className="size-3 rounded-[3px] border-2 border-dashed border-line-strong bg-paper" /> Not recorded yet
        </li>
        {chain?.simulated === true && (
          <li className="inline-flex items-center gap-2">
            <span aria-hidden="true" className="size-3 rounded-full border-2 border-thread" /> Local test chain, not public
          </li>
        )}
      </ul>

      {summary.length > 0 && (
        <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-4">
          {summary.map(([label, value]) => (
            <div key={label} className="bg-paper-raised p-3">
              <dt className="text-xs text-ink-3">{label}</dt>
              <dd className="mt-1 font-display text-lg text-ink tabular-nums">{value ? formatMoney(value) : '—'}</dd>
            </div>
          ))}
        </dl>
      )}

      <div className="mt-6 overflow-x-auto rounded-lg border border-line">
        <table className="w-full min-w-[40rem] text-sm">
          <caption className="sr-only">Contract events recorded for this campaign</caption>
          <thead className="bg-paper-sunken text-left text-xs uppercase tracking-wider text-ink-3">
            <tr>
              <th scope="col" className="px-3 py-2.5 font-medium">Time (UTC)</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Event</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Block</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Log</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Transaction hash</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line bg-paper-raised">
            {shown.map((event) => (
              <tr key={`${event.txHash ?? ''}-${event.logIndex ?? ''}`}>
                <td className="px-3 py-2.5 text-ink-2 tabular-nums">{formatAt(event.at) ?? '—'}</td>
                <td className="px-3 py-2.5 font-medium text-ink">{eventLabel(event.type)}</td>
                <td className="px-3 py-2.5 font-mono text-xs text-ink-2 tabular-nums">{event.blockNumber ?? '—'}</td>
                <td className="px-3 py-2.5 font-mono text-xs text-ink-2 tabular-nums">{event.logIndex ?? '—'}</td>
                <td className="px-3 py-2.5"><code className="font-mono text-xs text-ink-2" title={event.txHash ?? ''}>{shortHash(event.txHash, 10, 8) ?? '—'}</code></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {records.length === 0 && <p className="mt-2 text-sm text-ink-3">No contract events were returned for this campaign.</p>}
      {records.length > MAX_RECORDS && (
        <p className="mt-2 text-xs text-ink-3">Showing the {MAX_RECORDS} newest of {records.length} recorded events.</p>
      )}
    </section>
  )
}
