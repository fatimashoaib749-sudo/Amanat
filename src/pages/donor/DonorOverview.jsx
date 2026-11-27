import { Link } from 'react-router'
import { ArrowRight, Vote } from 'lucide-react'
import useAsync from '../../lib/useAsync.js'
import { getDonorDonations, getDonorObjections } from '../../services/portal.js'
import { formatAvax } from '../../lib/format.js'
import { PageHeader, StatGrid, Panel } from '../../components/app/Portal.jsx'
import StatusBadge from '../../components/ui/StatusBadge.jsx'
import Button from '../../components/ui/Button.jsx'
import { LoadingState, ErrorState, EmptyState } from '../../components/ui/States.jsx'
import DonationList from './DonationList.jsx'

export default function DonorOverview() {
  const dons = useAsync(getDonorDonations, [])
  const obj = useAsync(getDonorObjections, [])

  if (dons.loading || obj.loading) return <LoadingState rows={4} />
  if (dons.error) return <ErrorState onRetry={dons.retry}>Your donations could not be loaded.</ErrorState>

  const list = dons.data
  const sum = (k) => list.reduce((a, d) => a + d[k], 0)
  const openVotes = (obj.data ?? []).filter((o) => o.open)

  return (
    <>
      <PageHeader kicker="Donor" title="Your giving" actions={<Button as={Link} to="/campaigns" variant="secondary">Find a campaign</Button>}>
        Where every donation you made is right now.
      </PageHeader>

      <StatGrid
        items={[
          ['Given', formatAvax(sum('amount')), `${list.length} donations`],
          ['Your share released', formatAvax(sum('releasedShare')), 'Paid to destinations'],
          ['Your share locked', formatAvax(sum('lockedShare')), 'Held by the contract'],
          ['Campaigns supported', new Set(list.map((d) => d.campaignId)).size],
        ]}
      />
      <p className="mt-2 text-xs text-ink-3">Donations are pooled, so your shares are proportional to what you gave to each campaign.</p>

      {openVotes.length > 0 && (
        <Panel className="mt-8" title="Needs your attention">
          <ul className="flex flex-col gap-4">
            {openVotes.map((o) => (
              <li key={o.campaign.id + o.milestone.index} className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex gap-3">
                  <Vote className="mt-0.5 size-5 shrink-0 text-thread-text" aria-hidden="true" />
                  <div>
                    <p className="font-medium text-ink">{o.campaign.title}: Milestone {o.milestone.index}</p>
                    <p className="text-sm text-ink-2">Evidence submitted. You can object until {o.milestone.objectionEnds}.</p>
                  </div>
                </div>
                <Button as={Link} to="/donor/objections" size="sm" variant="secondary">Review evidence</Button>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <section className="mt-10">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-2xl text-ink">Recent donations</h2>
          <Link to="/donor/donations" className="inline-flex items-center gap-1 text-sm font-semibold text-amanat">All <ArrowRight className="size-4" aria-hidden="true" /></Link>
        </div>
        {list.length ? <DonationList donations={list.slice(0, 3)} /> : <EmptyState title="No donations yet">When you give, each donation appears here.</EmptyState>}
      </section>

      <p className="mt-10 flex flex-wrap items-center gap-2 text-sm text-ink-3">
        Status key: <StatusBadge status="locked" size="sm" /> <StatusBadge status="released" size="sm" /> <StatusBadge status="frozen" size="sm" />
      </p>
    </>
  )
}
