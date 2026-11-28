import { Link } from 'react-router'
import { ChevronRight } from 'lucide-react'
import { useCurrency } from '../../currency/currency.jsx'
import CampaignVisual from '../../components/public/CampaignVisual.jsx'
import StatusBadge from '../../components/ui/StatusBadge.jsx'

export default function DonationList({ donations }) {
  const { formatMoney } = useCurrency()
  const items = Array.isArray(donations) ? donations : []
  return (
    <ul className="flex flex-col divide-y divide-line">
      {items.map((d) => {
        const frozen = (d.campaign?.milestones ?? []).some((m) => m?.state === 'frozen')
        return (
          <li key={d.id}>
            <Link to={`/donor/donations/${d.id}`} className="grid grid-cols-[3rem_1fr_auto] items-center gap-4 py-4 hover:bg-paper-sunken">
              <CampaignVisual domain={d.campaign?.domain} size="sm" caption={false} className="size-12 rounded-md [&_svg.lucide]:size-6" />
              <div className="min-w-0">
                <p className="truncate font-medium text-ink">{d.campaign?.title ?? 'Campaign'}</p>
                <p className="text-sm text-ink-3 tabular-nums">{d.at} · {d.campaign?.org?.name}</p>
                <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-2">
                  <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-thread" />Released {formatMoney(d.releasedShare, 3)}</span>
                  <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-seal" />Locked {formatMoney(d.lockedShare, 3)}</span>
                  {frozen && <StatusBadge status="frozen" size="sm" />}
                </div>
              </div>
              <span className="flex items-center gap-2">
                <span className="font-display text-lg text-ink tabular-nums">{formatMoney(d.amount)}</span>
                <ChevronRight className="size-4 text-ink-3" aria-hidden="true" />
              </span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
