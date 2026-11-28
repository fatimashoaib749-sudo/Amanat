import { Link } from 'react-router'
import { ArrowRight, Vote } from 'lucide-react'
import useAsync from '../../lib/useAsync.js'
import { getDonorDonations, getDonorObjections } from '../../services/portal.js'
import { useCurrency } from '../../currency/currency.jsx'
import { PageHeader, StatGrid, Panel } from '../../components/app/Portal.jsx'
import Button from '../../components/ui/Button.jsx'
import { LoadingState, ErrorState, EmptyState } from '../../components/ui/States.jsx'
import DonationList from './DonationList.jsx'

export default function DonorOverview() {
  const { formatMoney } = useCurrency()
  const dons = useAsync(getDonorDonations, [])
  const obj = useAsync(getDonorObjections, [])

  if (dons.loading || obj.loading) return <LoadingState rows={4} />
  const failed = dons.error ? dons : obj.error ? obj : null
  if (failed) return <ErrorState onRetry={failed.retry}>This information could not be loaded.</ErrorState>

  const list = Array.isArray(dons.data) ? dons.data : []
  const openVotes = (Array.isArray(obj.data) ? obj.data : []).filter((o) => o?.open)
  const sum = (k) => list.reduce((a, d) => a + (Number(d?.[k]) || 0), 0)

  return (
    <>
      <PageHeader kicker="Donor" title="Your giving" actions={<Button as={Link} to="/campaigns" variant="secondary">Find a campaign</Button>}>
        Track your donations and open objections.
      </PageHeader>

      <StatGrid
        items={[
          ['Given', formatMoney(sum('amount')), `${list.length} donations`],
          ['Share released', formatMoney(sum('releasedShare'))],
          ['Share locked', formatMoney(sum('lockedShare'))],
          ['Campaigns supported', new Set(list.map((d) => d.campaignId).filter(Boolean)).size],
        ]}
      />

      <Panel className="mt-8" title="Open objections" action={<Link to="/donor/objections" className="inline-flex items-center gap-1 text-sm font-semibold text-amanat">View all <ArrowRight className="size-4" aria-hidden="true" /></Link>}>
        {openVotes.length ? (
          <ul className="flex flex-col gap-4">
            {openVotes.map((o) => (
              <li key={`${o.campaign?.id}:${o.milestone?.index}`} className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex gap-3">
                  <Vote className="mt-0.5 size-5 shrink-0 text-thread-text" aria-hidden="true" />
                  <div>
                    <p className="font-medium text-ink">{o.campaign?.title}: Milestone {o.milestone?.index}</p>
                    <p className="text-sm text-ink-2">Evidence is open for review until {o.milestone?.objectionEnds}.</p>
                  </div>
                </div>
                <Button as={Link} to="/donor/objections" size="sm" variant="secondary">Review</Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-2">Nothing to review right now.</p>
        )}
      </Panel>

      <Panel className="mt-8" title="Recent donations" action={<Link to="/donor/donations" className="inline-flex items-center gap-1 text-sm font-semibold text-amanat">View all <ArrowRight className="size-4" aria-hidden="true" /></Link>}>
        {list.length ? <DonationList donations={list.slice(0, 3)} /> : <EmptyState title="No donations yet">When you give, each donation appears here.</EmptyState>}
      </Panel>
    </>
  )
}
