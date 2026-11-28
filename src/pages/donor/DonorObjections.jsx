import { Link } from 'react-router'
import useAsync from '../../lib/useAsync.js'
import { getDonorObjections } from '../../services/portal.js'
import { useCurrency } from '../../currency/currency.jsx'
import { PageHeader, Panel, SimulatedAction } from '../../components/app/Portal.jsx'
import StatusBadge from '../../components/ui/StatusBadge.jsx'
import HashChip from '../../components/ui/HashChip.jsx'
import { LoadingState, ErrorState, EmptyState } from '../../components/ui/States.jsx'

const THRESHOLD = 0.3

function TallyBar({ tally }) {
  const pct = Math.min(100, Math.max(0, Number(tally) * 100 || 0))
  return (
    <div className="flex flex-col gap-1.5">
      <div role="img" aria-label={`Freeze votes: ${pct.toFixed(0)}% of donated funds.`} className="relative h-2.5 rounded-full bg-paper-sunken">
        <span className="absolute inset-y-0 left-0 rounded-full bg-alert" style={{ width: `${pct}%` }} />
        <span className="absolute -top-1 -bottom-1 w-0.5 bg-ink" style={{ left: `${THRESHOLD * 100}%` }} aria-hidden="true" />
      </div>
      <p className="text-xs text-ink-3">Freeze votes {pct.toFixed(0)}% · threshold {THRESHOLD * 100}% (example)</p>
    </div>
  )
}

export default function DonorObjections() {
  const { formatMoney } = useCurrency()
  const { data, loading, error, retry } = useAsync(getDonorObjections, [])
  const list = Array.isArray(data) ? data : []

  return (
    <>
      <PageHeader kicker="Donor" title="Objections">Review evidence and vote on open milestones.</PageHeader>

      {loading ? <LoadingState rows={3} /> : error ? <ErrorState onRetry={retry}>Objections could not be loaded.</ErrorState> : list.length === 0 ? (
        <EmptyState title="Nothing to review">No campaign you gave to has an open objection window.</EmptyState>
      ) : (
        <div className="flex flex-col gap-6">
          {list.map((o) => (
            <Panel
              key={`${o.campaign?.id}:${o.milestone?.index}`}
              title={`${o.campaign?.title}: Milestone ${o.milestone?.index}, ${o.milestone?.title}`}
              action={<StatusBadge status={o.open ? 'objection_open' : 'frozen'} size="sm" />}
            >
              <div className="grid gap-6 md:grid-cols-2">
                <div className="flex flex-col gap-3 text-sm">
                  <p className="text-ink-2">Evidence: <span className="text-ink">{o.milestone?.proof?.label}</span>, submitted {o.milestone?.proof?.submittedAt}</p>
                  <HashChip label="Fingerprint" value={o.milestone?.proof?.hash} sample />
                  <p className="text-ink-2">Would pay <span className="font-medium text-ink">{formatMoney(o.milestone?.amount)}</span> to {o.milestone?.destination?.name}.</p>
                  <p className="text-xs text-ink-3">The evidence file will appear here when storage is connected.</p>
                  <Link to={`/campaigns/${o.campaign?.id}`} className="text-sm font-medium text-amanat underline underline-offset-2">Open campaign</Link>
                </div>
                <div className="flex flex-col gap-4">
                  <TallyBar tally={o.tally} />
                  <p className="text-sm text-ink-2">
                    Your weight: {formatMoney(o.myAmount)} given, {((Number(o.weight) || 0) * 100).toFixed(1)}% of campaign donations.
                  </p>
                  {o.open ? (
                    <SimulatedAction
                      variant="danger"
                      call="voteToFreeze(campaignId, milestone)"
                      effect="Your wallet vote counts in proportion to your donation."
                    >
                      Vote to freeze
                    </SimulatedAction>
                  ) : (
                    <p className="rounded-md border border-alert bg-alert-soft p-3 text-sm text-ink">{o.milestone?.frozenNote}</p>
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
