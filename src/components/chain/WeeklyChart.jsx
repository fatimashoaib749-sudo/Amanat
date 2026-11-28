import { useState } from 'react'
import { useCurrency } from '../../currency/currency.jsx'

const W = 900
const H = 260
const PAD = { l: 48, r: 12, t: 12, b: 34 }

const label = (iso) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })

function niceMax(v) {
  const p = 10 ** Math.floor(Math.log10(Math.max(v, 1)))
  return Math.ceil(v / p) * p
}

/**
 * Weekly money in (donations) and money out (releases), on one AVAX axis.
 * Grouped thin bars with a 2px gap; hover a week for exact values.
 */
export default function WeeklyChart({ series }) {
  const { display, formatMoney } = useCurrency()
  const [hi, setHi] = useState(null)
  const max = niceMax(Math.max(...series.map((s) => Math.max(s.donated, s.released)), 1))
  const plotW = W - PAD.l - PAD.r
  const plotH = H - PAD.t - PAD.b
  const slot = plotW / series.length
  const bw = Math.max(3, Math.min(14, (slot - 6) / 2))
  const y = (v) => PAD.t + plotH - (v / max) * plotH
  const ticks = [0, max / 2, max]
  const every = Math.ceil(series.length / 8)

  return (
    <div className="relative">
      <ul className="mb-3 flex flex-wrap gap-4 text-sm text-ink-2" aria-label="Legend">
        <li className="inline-flex items-center gap-2"><span className="size-3 rounded-sm bg-seal" aria-hidden="true" /> Donated into the contract</li>
        <li className="inline-flex items-center gap-2"><span className="size-3 rounded-sm bg-thread" aria-hidden="true" /> Released to destinations</li>
      </ul>
      <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="img" aria-label={`Weekly donations and releases in ${display === 'pkr' ? 'PKR' : 'AVAX'} across ${series.length} weeks. A table view follows.`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeWidth="1" />
            <text x={PAD.l - 8} y={y(t)} dy="0.35em" textAnchor="end" className="fill-ink-3 font-sans text-[11px] tabular-nums">{formatMoney(t, 0).replace(/ AVAX$/, '')}</text>
          </g>
        ))}
        <text x={PAD.l - 8} y={PAD.t - 2} textAnchor="end" className="fill-ink-3 font-sans text-[10px]" dy="-0.2em">{display === 'pkr' ? 'PKR' : 'AVAX'}</text>
        {series.map((s, i) => {
          const x = PAD.l + i * slot + slot / 2
          return (
            <g key={s.week} onMouseEnter={() => setHi(i)} onMouseLeave={() => setHi(null)}>
              <rect x={x - slot / 2} y={PAD.t} width={slot} height={plotH} fill={hi === i ? 'var(--paper-sunken)' : 'transparent'} />
              {s.donated > 0 && <rect x={x - bw - 1} y={y(s.donated)} width={bw} height={Math.max(1, plotH + PAD.t - y(s.donated))} rx="2" fill="var(--seal)" />}
              {s.released > 0 && <rect x={x + 1} y={y(s.released)} width={bw} height={Math.max(1, plotH + PAD.t - y(s.released))} rx="2" fill="var(--thread)" />}
              {i % every === 0 && <text x={x} y={H - 12} textAnchor="middle" className="fill-ink-3 font-sans text-[11px]">{label(s.week)}</text>}
            </g>
          )
        })}
      </svg>
      {hi != null && (
        <div role="status" className="pointer-events-none absolute top-8 z-10 rounded-md border border-line bg-paper-raised px-3 py-2 text-xs shadow-2"
          style={{ left: `clamp(0px, calc(${((PAD.l + hi * slot + slot / 2) / W) * 100}% - 6rem), calc(100% - 12rem))` }}>
          <p className="font-semibold text-ink">Week of {label(series[hi].week)}</p>
          <p className="text-ink-2">Donated {formatMoney(series[hi].donated)} ({series[hi].donations} gifts)</p>
          <p className="text-ink-2">Released {formatMoney(series[hi].released)}</p>
        </div>
      )}
    </div>
  )
}
