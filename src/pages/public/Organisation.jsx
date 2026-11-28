import { Link, useParams } from 'react-router'
import { ChevronRight, MapPin } from 'lucide-react'
import useAsync from '../../lib/useAsync.js'
import { getOrganisation } from '../../services/index.js'
import { useCurrency } from '../../currency/currency.jsx'
import StatusBadge from '../../components/ui/StatusBadge.jsx'
import HashChip from '../../components/ui/HashChip.jsx'
import CampaignRow from '../../components/public/CampaignRow.jsx'
import { LoadingState, ErrorState, EmptyState } from '../../components/ui/States.jsx'
import Button from '../../components/ui/Button.jsx'

export default function Organisation() {
  const { formatMoney } = useCurrency()
  const { id } = useParams()
  const { data: o, loading, error, retry } = useAsync(() => getOrganisation(id), [id])

  if (loading) return <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6"><LoadingState rows={4} label="Loading organisation" /></div>
  if (error) return <div className="mx-auto max-w-3xl px-4 py-16"><ErrorState onRetry={retry}>This organisation could not be loaded.</ErrorState></div>
  if (!o)
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <EmptyState level={1} title="Organisation not found" action={<Button as={Link} to="/organisations" size="sm">See all organisations</Button>} />
      </div>
    )

  const campaigns = o.campaigns ?? []
  const released = campaigns.reduce((a, c) => a + (c.money?.released ?? 0), 0)
  const milestones = campaigns.flatMap((c) => c.milestones ?? [])
  const milestonesDone = milestones.filter((m) => m.state === 'released').length

  return (
    <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-6">
      <nav aria-label="Breadcrumb" className="mb-6 text-sm text-ink-3">
        <ol className="flex items-center gap-1">
          <li><Link to="/organisations" className="hover:text-ink">Organisations</Link></li>
          <li aria-hidden="true"><ChevronRight className="size-3.5" /></li>
          <li aria-current="page" className="text-ink-2">{o.name}</li>
        </ol>
      </nav>

      <header className="grid gap-8 border-b border-line pb-10 lg:grid-cols-[1fr_22rem]">
        <div>
          <StatusBadge status={o.verification} showSource />
          <h1 className="mt-4 font-display text-4xl leading-tight font-medium tracking-tight sm:text-5xl">{o.name}</h1>
          <p className="mt-3 inline-flex items-center gap-1.5 text-ink-3"><MapPin className="size-4" aria-hidden="true" />{o.city}, {o.province}</p>
          <p className="mt-5 max-w-2xl text-lg text-ink-2">{o.about}</p>
        </div>
        <dl className="grid grid-cols-2 gap-px self-start overflow-hidden rounded-lg border border-line bg-line">
          {[
            ['Joined', o.joined],
            ['Documents checked', o.verifiedOn ?? 'Pending'],
            ['Released to destinations', formatMoney(released, 1)],
            ['Milestones released', `${milestonesDone} of ${milestones.length}`],
          ].map(([k, v]) => (
            <div key={k} className="bg-paper-raised p-4">
              <dt className="text-xs font-medium uppercase tracking-wider text-ink-3">{k}</dt>
              <dd className="mt-1 font-display text-lg text-ink tabular-nums">{v}</dd>
            </div>
          ))}
          <div className="col-span-2 bg-paper-raised p-4">
            <dt className="mb-1.5 text-xs font-medium uppercase tracking-wider text-ink-3">Organisation wallet</dt>
            <dd><HashChip kind="address" value={o.wallet} sample /></dd>
          </div>
        </dl>
      </header>

      <section aria-labelledby="org-campaigns" className="pt-10">
        <h2 id="org-campaigns" className="mb-6 font-display text-3xl font-medium">Campaigns</h2>
        {campaigns.length === 0 ? (
          <EmptyState title="No campaigns yet">This organisation hasn’t started a campaign yet.</EmptyState>
        ) : (
          <div className="grid gap-5">{campaigns.map((c) => <CampaignRow key={c.id} campaign={c} />)}</div>
        )}
      </section>
    </div>
  )
}
