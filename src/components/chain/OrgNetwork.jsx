import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { motion, useReducedMotion } from 'motion/react'
import { useCurrency } from '../../currency/currency.jsx'

const W = 1200
const H = 700
const CX = W / 2
const CY = H / 2
const rad = (deg) => (deg * Math.PI) / 180
// Elliptical rings so the graph uses the wide canvas.
const at = (r, deg, sx = 1.5) => [CX + r * sx * Math.cos(rad(deg)), CY + r * Math.sin(rad(deg))]
const clip = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s)

function spread(items, minGap) {
  const s = [...items].sort((a, b) => a.angle - b.angle)
  for (let pass = 0; pass < 20; pass++) {
    for (let i = 1; i < s.length; i++) if (s[i].angle - s[i - 1].angle < minGap) s[i].angle = s[i - 1].angle + minGap
  }
  return s
}

/**
 * The Amanat network: the contract at the centre, organisations around it,
 * their campaigns, and the destinations those campaigns pay. Solid thread =
 * money released; dashed = planned but not paid. Pending organisations have
 * no campaigns because they can't raise money until verified.
 */
export default function OrgNetwork({ orgs, campaigns }) {
  const { formatMoney } = useCurrency()
  const navigate = useNavigate()
  const reduce = useReducedMotion()
  const [focus, setFocus] = useState(null) // org id

  const g = useMemo(() => {
    const step = 360 / orgs.length
    const orgNodes = orgs.map((o, i) => ({ ...o, angle: -90 + i * step, pos: at(150, -90 + i * step, 1.35) }))
    const campNodes = []
    for (const o of orgNodes) {
      const mine = campaigns.filter((c) => c.orgId === o.id)
      mine.forEach((c, j) => {
        const angle = o.angle + (j - (mine.length - 1) / 2) * 16
        campNodes.push({ ...c, angle, pos: at(235, angle, 1.42), org: o })
      })
    }
    const destMap = new Map()
    for (const c of campNodes) {
      for (const m of c.milestones) {
        const d = destMap.get(m.destination.name) ?? { name: m.destination.name, type: m.destination.type, angles: [], links: [] }
        d.angles.push(c.angle)
        d.links.push({ campaign: c, released: m.state === 'released', amount: m.amount })
        destMap.set(m.destination.name, d)
      }
    }
    const dests = spread([...destMap.values()].map((d) => ({ ...d, angle: d.angles.reduce((a, x) => a + x, 0) / d.angles.length })), 18)
      .map((d) => ({ ...d, pos: at(300, d.angle, 1.45) }))
    return { orgNodes, campNodes, dests }
  }, [orgs, campaigns])

  const active = (orgId) => !focus || focus === orgId
  const draw = (i) => (reduce ? {} : { initial: { pathLength: 0, opacity: 0 }, animate: { pathLength: 1, opacity: 1 }, transition: { delay: 0.2 + i * 0.03, duration: 0.6 } })
  const pop = (i) => (reduce ? {} : { initial: { scale: 0, opacity: 0 }, animate: { scale: 1, opacity: 1 }, transition: { delay: 0.1 + i * 0.04, type: 'spring', stiffness: 260, damping: 20 } })
  const curve = ([x1, y1], [x2, y2]) => `M${x1},${y1} Q${(x1 + x2) / 2 + (CX - (x1 + x2) / 2) * 0.12},${(y1 + y2) / 2 + (CY - (y1 + y2) / 2) * 0.12} ${x2},${y2}`

  const nodeProps = (href, label, orgId) => ({
    role: 'link',
    tabIndex: 0,
    'aria-label': label,
    className: 'cursor-pointer outline-none [&:focus-visible>circle]:stroke-ink [&:focus-visible>rect]:stroke-ink',
    onClick: () => navigate(href),
    onKeyDown: (e) => { if (e.key === 'Enter') navigate(href) },
    onMouseEnter: () => setFocus(orgId),
    onMouseLeave: () => setFocus(null),
    onFocus: () => setFocus(orgId),
    onBlur: () => setFocus(null),
  })

  return (
    <div className="overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${H}`} className="block w-full min-w-[50rem]" role="group" aria-label="Network of organisations, their campaigns and the destinations they pay">
        <defs>
          <filter id="net-halo"><feMorphology operator="dilate" radius="2" in="SourceAlpha" result="d" /><feFlood floodColor="var(--paper-raised)" /><feComposite in2="d" operator="in" /><feMerge><feMergeNode /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        </defs>

        {/* Edges */}
        <g fill="none">
          {g.orgNodes.map((o, i) => (
            <motion.path key={o.id} d={curve([CX, CY], o.pos)} {...draw(i)}
              stroke="var(--amanat)" strokeWidth="1.5" strokeDasharray={o.verification === 'org_verified' ? undefined : '4 4'} strokeOpacity={active(o.id) ? 0.55 : 0.08} />
          ))}
          {g.campNodes.map((c, i) => (
            <motion.path key={c.id} d={curve(c.org.pos, c.pos)} {...draw(i + 6)}
              stroke={`var(--viz-${c.domain})`} strokeWidth="2.5" strokeOpacity={active(c.orgId) ? 0.75 : 0.08} />
          ))}
          {g.dests.flatMap((d) => d.links.map((l, j) => (
            <motion.path key={d.name + l.campaign.id + j} d={curve(l.campaign.pos, d.pos)} {...draw(14 + j)}
              stroke={l.released ? 'var(--thread)' : 'var(--line-strong)'} strokeWidth={l.released ? 1.5 + l.amount / 6 : 1.25}
              strokeDasharray={l.released ? undefined : '3 4'} strokeOpacity={active(l.campaign.orgId) ? 0.85 : 0.06} />
          )))}
        </g>

        {/* Contract at the centre, drawn as the Amanat arch */}
        <motion.g {...pop(0)} style={{ transformOrigin: `${CX}px ${CY}px` }}>
          <circle cx={CX} cy={CY} r="34" fill="var(--seal-soft)" stroke="var(--seal)" strokeWidth="2" />
          <path d={`M${CX - 13} ${CY + 15} V${CY - 1} C${CX - 13} ${CY - 9} ${CX - 7} ${CY - 15} ${CX} ${CY - 19} C${CX + 7} ${CY - 15} ${CX + 13} ${CY - 9} ${CX + 13} ${CY - 1} V${CY + 15}`} fill="none" stroke="var(--seal)" strokeWidth="2.5" />
          <text x={CX} y={CY + 56} textAnchor="middle" filter="url(#net-halo)" className="fill-ink font-sans text-[17px] font-semibold">Amanat contract</text>
        </motion.g>

        {/* Destinations */}
        {g.dests.map((d, i) => {
          const dim = focus && !d.links.some((l) => l.campaign.orgId === focus)
          const right = Math.cos(rad(d.angle)) >= 0
          return (
            <motion.g key={d.name} {...pop(20 + i)} style={{ transformOrigin: `${d.pos[0]}px ${d.pos[1]}px` }} opacity={dim ? 0.2 : 1}>
              <rect x={d.pos[0] - 6} y={d.pos[1] - 6} width="12" height="12" rx="2" fill="var(--paper-raised)" stroke={d.links.some((l) => l.released) ? 'var(--thread)' : 'var(--line-strong)'} strokeWidth="2" />
              <text x={d.pos[0] + (right ? 11 : -11)} y={d.pos[1]} dy="0.35em" textAnchor={right ? 'start' : 'end'} filter="url(#net-halo)" className="fill-ink-2 font-sans text-[15px]">{clip(d.name, 24)}</text>
            </motion.g>
          )
        })}

        {/* Campaigns */}
        {g.campNodes.map((c, i) => (
          <motion.g key={c.id} {...pop(8 + i)} style={{ transformOrigin: `${c.pos[0]}px ${c.pos[1]}px` }} opacity={active(c.orgId) ? 1 : 0.2}
            {...nodeProps(`/campaigns/${c.id}`, `${c.title}, ${formatMoney(c.money.raised)} raised. Open campaign.`, c.orgId)}>
            <circle cx={c.pos[0]} cy={c.pos[1]} r={7 + Math.sqrt(c.money.raised)} fill={c.status === 'completed' ? 'var(--paper-raised)' : `var(--viz-${c.domain})`}
              stroke={c.status === 'completed' ? `var(--viz-${c.domain})` : 'var(--paper-raised)'} strokeWidth={c.status === 'completed' ? 3 : 2} />
          </motion.g>
        ))}

        {/* Organisations */}
        {g.orgNodes.map((o, i) => (
          <motion.g key={o.id} {...pop(1 + i)} style={{ transformOrigin: `${o.pos[0]}px ${o.pos[1]}px` }} opacity={active(o.id) ? 1 : 0.25}
            {...nodeProps(`/organisations/${o.id}`, `${o.name}, ${o.verification === 'org_verified' ? 'verified' : 'verification pending'}. Open profile.`, o.id)}>
            <circle cx={o.pos[0]} cy={o.pos[1]} r="13" fill="var(--paper-raised)" stroke="var(--amanat)" strokeWidth="3" strokeDasharray={o.verification === 'org_verified' ? undefined : '3 3'} />
            {o.verification === 'org_verified' && <circle cx={o.pos[0]} cy={o.pos[1]} r="5" fill="var(--amanat)" />}
            <text x={o.pos[0]} y={o.pos[1] + 32} textAnchor="middle" filter="url(#net-halo)" className="fill-ink font-sans text-[16px] font-semibold">{clip(o.name, 26)}</text>
          </motion.g>
        ))}
      </svg>
    </div>
  )
}
