import { Link } from 'react-router'
import useAsync from '../../lib/useAsync.js'
import { getDonorObjections } from '../../services/portal.js'
import { formatAvax } from '../../lib/format.js'
import { PageHeader, Panel, SimulatedAction } from '../../components/app/Portal.jsx'
import StatusBadge from '../../components/ui/StatusBadge.jsx'
import HashChip from '../../components/ui/HashChip.jsx'
import { LoadingState, ErrorState, EmptyState } from '../../components/ui/States.jsx'

const THRESHOLD = 0.3 // example value; not decided

function TallyBar({ tally }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div role="img" aria-label={`Freeze votes: ${(tally * 100).toFixed(0)}% of donated funds. Example threshold 30%.`} className="relative h-2.5 rounded-full bg-paper-sunken">
        <span className="absolute inset-y-0 left-0 rounded-full bg-alert" style={{ width: `${Math.min(100, tally * 100)}%` }} />
        <span className="absolute -top-1 -bottom-1 w-0.5 bg-ink" style={{ left: `${THRESHOLD * 100}%` }} aria-hidden="true" />
      </div>
      <p className="text-xs text-ink-3">Freeze votes {(tally * 100).toFixed(0)}% of donated funds · threshold {THRESHOLD * 100}% (example value)</p>
    </div>
  )
}

export default function DonorObjections() {
  const { data, loading, error, retry } = useAsync(getDonorObjections, [])

  return (
    <>
      <PageHeader kicker="Donor" title="Objections">
        When an organisation submits evidence for a campaign you gave to, you can vote to freeze that milestone during the objection window.
        Your vote counts in proportion to what you gave.
      </PageHeader>

      {loading ? <LoadingState rows={3} /> : error ? <ErrorState onRetry={retry}>Objections could not be loaded.</ErrorState> : data.length === 0 ? (
        <EmptyState title="Nothing to review">No campaign you gave to has an open objection window.</EmptyState>
      ) : (
        <div className="flex flex-col gap-6">
          {data.map((o) => (
            <Panel
              key={o.campaign.id + o.milestone.index}
              title={<span>{o.campaign.title}: Milestone {o.milestone.index}, {o.milestone.title}</span>}
              action={<StatusBadge status={o.open ? 'objection_open' : 'frozen'} size="sm" />}
            >
              <div className="grid gap-6 md:grid-cols-2">
                <div className="flex flex-col gap-3 text-sm">
                  <p className="text-ink-2">Evidence: <span className="text-ink">{o.milestone.proof.label}</span>, submitted {o.milestone.proof.submittedAt}</p>
                  <HashChip label="Fingerprint" value={o.milestone.proof.hash} sample />
                  <p className="text-ink-2">Would pay <span className="font-medium text-ink">{formatAvax(o.milestone.amount)}</span> to {o.milestone.destination.name}.</p>
                  <p className="text-xs text-ink-3">The evidence file itself will be viewable here once file storage (IPFS) is connected.</p>
                  <Link to={`/campaigns/${o.campaign.id}`} className="text-sm font-medium text-amanat underline underline-offset-2">Open campaign</Link>
                </div>
                <div className="flex flex-col gap-4">
                  <TallyBar tally={o.tally} />
                  <p className="text-sm text-ink-2">
                    Your weight: {formatAvax(o.myAmount)} given, {(o.weight * 100).toFixed(1)}% of the campaign’s donations.
                  </p>
                  {o.open ? (
                    <SimulatedAction
                      variant="danger"
                      call="voteToFreeze(campaignId, milestone)"
                      effect="from your wallet, counting once, weighted by your donation."
                    >
                      Vote to freeze this milestone
                    </SimulatedAction>
                  ) : (
                    <p className="rounded-md border border-alert bg-alert-soft p-3 text-sm text-ink">{o.milestone.frozenNote}</p>
                  )}
                </div>
              </div>
            </Panel>
          ))}
        </div>
      )}
    </>
  )
}
