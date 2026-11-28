import { useMemo, useRef, useState } from 'react'
import { sankey, sankeyLinkHorizontal } from 'd3-sankey'
import { useReducedMotion } from 'motion/react'
import { useCurrency } from '../../currency/currency.jsx'

const W = 1000
const vizColor = (domain) => `var(--viz-${domain})`
const clip = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s)

/**
 * Transparency in Motion: where all donated money is right now.
 * Donors → smart contract → campaigns → paid to destinations / still locked.
 * Spending is deliberately absent: a payment is not proof of spending.
 */
export default function FlowSankey({ campaigns, selected, onSelect }) {
  const { formatMoney } = useCurrency()
  const reduce = useReducedMotion()
  const wrap = useRef(null)
  const [tip, setTip] = useState(null)
  const H = Math.max(400, 80 + campaigns.length * 62)

  const graph = useMemo(() => {
    const nodes = [
      { id: 'donors', name: 'Donors', kind: 'donors' },
      { id: 'contract', name: 'Smart contract', kind: 'contract' },
    ]
    const links = []
    const seenDest = new Set()
    let anyLocked = false
    links.push({ source: 'donors', target: 'contract', value: campaigns.reduce((a, c) => a + c.money.raised, 0), kind: 'in' })

    for (const c of campaigns) {
      nodes.push({ id: `c:${c.id}`, name: c.title, kind: 'campaign', campaign: c })
      links.push({ source: 'contract', target: `c:${c.id}`, value: c.money.raised, kind: 'allocated', campaign: c })
      const paid = new Map()
      for (const m of c.milestones.filter((x) => x.state === 'released')) {
        const cur = paid.get(m.destination.name) ?? { value: 0, type: m.destination.type }
        cur.value += m.amount
        paid.set(m.destination.name, cur)
      }
      for (const [name, { value, type }] of paid) {
        if (!seenDest.has(name)) {
          seenDest.add(name)
          nodes.push({ id: `d:${name}`, name, kind: 'destination', type })
        }
        links.push({ source: `c:${c.id}`, target: `d:${name}`, value, kind: 'released', campaign: c })
      }
      if (c.money.locked > 0.0001) {
        anyLocked = true
        links.push({ source: `c:${c.id}`, target: 'locked', value: c.money.locked, kind: 'locked', campaign: c })
      }
    }
    if (anyLocked) nodes.push({ id: 'locked', name: 'Still locked in the contract', kind: 'locked' })

    return sankey()
      .nodeId((d) => d.id)
      .nodeWidth(12)
      .nodePadding(18)
      .nodeSort(null)
      .extent([[150, 12], [W - 250, H - 12]])({ nodes: nodes.map((d) => ({ ...d })), links: links.map((d) => ({ ...d })) })
  }, [campaigns, H])

  const path = sankeyLinkHorizontal()

  const linkStyle = (l) => {
    const active = !selected || !l.campaign || l.campaign.id === selected
    const base = {
      in: { stroke: 'var(--seal)', o: 0.28 },
      allocated: { stroke: vizColor(l.campaign?.domain), o: 0.32 },
      released: { stroke: vizColor(l.campaign?.domain), o: 0.6 },
      locked: { stroke: 'var(--seal)', o: 0.22 },
    }[l.kind]
    return { stroke: base.stroke, strokeOpacity: active ? base.o : 0.06 }
  }

  const nodeFill = (n) =>
    ({ donors: 'var(--ink-3)', contract: 'var(--seal)', campaign: vizColor(n.campaign?.domain), destination: 'var(--thread)', locked: 'var(--seal)' })[n.kind]

  function show(e, text) {
    const r = wrap.current.getBoundingClientRect()
    setTip({ x: e.clientX - r.left, y: e.clientY - r.top, text })
  }

  const linkText = (l) =>
    l.kind === 'in' ? `Donated to the contract: ${formatMoney(l.value)}`
      : l.kind === 'allocated' ? `${l.campaign.title}: ${formatMoney(l.value)} raised`
        : l.kind === 'released' ? `Paid to ${l.target.name}: ${formatMoney(l.value)}`
          : `${l.campaign.title}: ${formatMoney(l.value)} still locked`

  return (
    <div ref={wrap} className="relative overflow-x-auto" onMouseLeave={() => setTip(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} className="block w-full min-w-[46rem]" role="group" aria-label="Flow of donated money from donors through the smart contract to campaigns, then to destinations or still locked">
        <defs>
          <filter id="halo"><feMorphology operator="dilate" radius="2" in="SourceAlpha" result="d" /><feFlood floodColor="var(--paper-raised)" /><feComposite in2="d" operator="in" /><feMerge><feMergeNode /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        </defs>

        <g fill="none">
          {graph.links.map((l, i) => {
            const d = path(l)
            const s = linkStyle(l)
            return (
              <g key={i}>
                <path
                  d={d}
                  stroke={s.stroke}
                  strokeOpacity={s.strokeOpacity}
                  strokeWidth={Math.max(1.5, l.width)}
                  onMouseMove={(e) => show(e, linkText(l))}
                  style={{ transition: 'stroke-opacity 200ms' }}
                />
                {!reduce && (l.kind === 'released' || l.kind === 'in') && s.strokeOpacity > 0.1 &&
                  Array.from({ length: l.kind === 'in' ? 4 : 2 }, (_, k) => (
                    <circle key={k} r={l.kind === 'in' ? 3 : 3.5} fill="var(--thread)" stroke="var(--paper-raised)" strokeWidth="1.5" pointerEvents="none" visibility="hidden">
                      <set attributeName="visibility" to="visible" begin={`${k * (l.kind === 'in' ? 1.25 : 1.8) + i * 0.3}s`} />
                      <animateMotion dur={l.kind === 'in' ? '5s' : '3.6s'} begin={`${k * (l.kind === 'in' ? 1.25 : 1.8) + i * 0.3}s`} repeatCount="indefinite" path={d} />
                    </circle>
                  ))}
              </g>
            )
          })}
        </g>

        {graph.nodes.map((n) => {
          const h = Math.max(2, n.y1 - n.y0)
          const isCampaign = n.kind === 'campaign'
          const on = selected === n.campaign?.id
          const labelLeft = n.kind === 'donors'
          const label = (
            <text
              x={labelLeft ? n.x0 - 8 : n.x1 + 8}
              y={(n.y0 + n.y1) / 2}
              dy="0.35em"
              textAnchor={labelLeft ? 'end' : 'start'}
              filter="url(#halo)"
              className={`font-sans text-[13px] ${on ? 'fill-ink font-semibold' : n.kind === 'contract' || n.kind === 'locked' ? 'fill-ink font-semibold' : 'fill-ink-2'}`}
            >
              {isCampaign ? clip(n.name, 24) : clip(n.name, 30)}
              {!isCampaign && <tspan className="fill-ink-3 font-normal"> {formatMoney(n.value, n.value < 10 ? 2 : 1)}</tspan>}
            </text>
          )
          const rect = <rect x={n.x0} y={n.y0} width={n.x1 - n.x0} height={h} rx="3" fill={nodeFill(n)} />

          if (!isCampaign) return <g key={n.id} onMouseMove={(e) => show(e, `${n.name}: ${formatMoney(n.value)}`)}>{rect}{label}</g>

          return (
            <g
              key={n.id}
              role="button"
              tabIndex={0}
              aria-pressed={on}
              aria-label={`${n.name}: ${formatMoney(n.value)} raised. ${on ? 'Selected.' : 'Select to highlight its flow.'}`}
              className="cursor-pointer outline-none focus-visible:[&>rect]:stroke-ink focus-visible:[&>rect]:stroke-2"
              onClick={() => onSelect(on ? null : n.campaign.id)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(on ? null : n.campaign.id) } }}
              onMouseMove={(e) => show(e, `${n.name}: ${formatMoney(n.value)} raised. Click to highlight.`)}
            >
              <rect x={n.x0 - 4} y={n.y0 - 3} width={n.x1 - n.x0 + 8} height={h + 6} fill="transparent" />
              {rect}
              {label}
            </g>
          )
        })}
      </svg>

      {tip && (
        <div role="status" className="pointer-events-none absolute z-10 max-w-xs -translate-x-1/2 -translate-y-full rounded-md border border-line bg-paper-raised px-3 py-2 text-xs text-ink shadow-2"
          style={{ left: tip.x, top: tip.y - 10 }}>
          {tip.text}
        </div>
      )}
    </div>
  )
}
