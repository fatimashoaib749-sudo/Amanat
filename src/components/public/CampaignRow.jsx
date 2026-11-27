import { Link } from 'react-router'
import { MapPin, ArrowRight } from 'lucide-react'
import { DOMAINS } from '../../data/domains.js'
import CampaignVisual from './CampaignVisual.jsx'
import MoneyBar from './MoneyBar.jsx'
import StatusBadge from '../ui/StatusBadge.jsx'
import { formatAvax } from '../../lib/format.js'

/** One campaign in a list: visual, purpose, who runs it, and where its money is. */
export default function CampaignRow({ campaign: c }) {
  const d = DOMAINS[c.domain]
  return (
    <article className="group relative grid overflow-hidden rounded-lg border border-line bg-paper-raised transition-shadow hover:shadow-2 sm:grid-cols-[13rem_1fr]">
      <CampaignVisual domain={c.domain} size="sm" className="h-36 sm:h-full" caption={false} />
      <div className="flex flex-col gap-3 p-5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium uppercase tracking-wider text-ink-3">
          <span style={{ color: 'var(--ink-2)' }}>{d.short}</span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1 normal-case tracking-normal"><MapPin className="size-3.5" aria-hidden="true" />{c.place.district}, {c.place.province}</span>
        </div>
        <h3 className="font-display text-xl leading-snug text-ink">
          <Link to={`/campaigns/${c.id}`} className="after:absolute after:inset-0 focus-visible:underline">
            {c.title}
          </Link>
        </h3>
        <p className="text-sm text-ink-2">by <span className="font-medium text-ink">{c.org.name}</span></p>
        <div className="mt-auto flex flex-col gap-3 pt-1">
          <div className="flex items-baseline justify-between gap-2 text-sm">
            <span><strong className="font-display text-lg text-ink">{formatAvax(c.money.raised)}</strong> <span className="text-ink-3">of {formatAvax(c.goal)}</span></span>
            <span className="text-ink-3">{c.donors} donors</span>
          </div>
          <MoneyBar money={c.money} legend={false} />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              {c.status === 'completed' && <StatusBadge status="campaign_completed" size="sm" />}
              {c.audit && <StatusBadge status={c.audit.status} size="sm" />}
              {c.milestones.some((m) => m.state === 'frozen') && <StatusBadge status="frozen" size="sm" />}
              {c.milestones.some((m) => m.state === 'objection_open') && <StatusBadge status="objection_open" size="sm" />}
            </div>
            <span className="inline-flex items-center gap-1 text-sm font-semibold text-amanat">View <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" /></span>
          </div>
        </div>
      </div>
    </article>
  )
}
