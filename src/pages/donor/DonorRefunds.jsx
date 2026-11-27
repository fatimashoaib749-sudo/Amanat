import { Link } from 'react-router'
import useAsync from '../../lib/useAsync.js'
import { getDonorRefunds } from '../../services/portal.js'
import { formatAvax } from '../../lib/format.js'
import { PageHeader, Panel, SimulatedAction } from '../../components/app/Portal.jsx'
import StatusBadge from '../../components/ui/StatusBadge.jsx'
import RefundSplit from '../../components/public/RefundSplit.jsx'
import { LoadingState, ErrorState, EmptyState } from '../../components/ui/States.jsx'

export default function DonorRefunds() {
  const { data, loading, error, retry } = useAsync(getDonorRefunds, [])

  return (
    <>
      <PageHeader kicker="Donor" title="Refunds">
        Refunds come from the smart contract, never from a person’s wallet. Only money still locked can be returned.
      </PageHeader>

      {loading ? <LoadingState rows={2} /> : error ? <ErrorState onRetry={retry}>Refund information could not be loaded.</ErrorState> : data.length === 0 ? (
        <EmptyState title="No refunds apply">None of the campaigns you gave to are frozen or cancelled.</EmptyState>
      ) : (
        <div className="flex flex-col gap-6">
          {data.map((d) => (
            <Panel key={d.id} title={d.campaign.title} action={<StatusBadge status="frozen" size="sm" />}>
              <div className="grid gap-6 md:grid-cols-2">
                <dl className="flex flex-col gap-3 text-sm">
                  <div className="flex justify-between gap-4"><dt className="text-ink-2">You gave</dt><dd className="font-medium text-ink tabular-nums">{formatAvax(d.amount)}</dd></div>
                  <div className="flex justify-between gap-4"><dt className="text-ink-2">Your share already released</dt><dd className="font-medium text-ink tabular-nums">{formatAvax(d.releasedShare, 3)}</dd></div>
                  <div className="flex justify-between gap-4 border-t border-line pt-3"><dt className="text-ink-2">Your share still locked</dt><dd className="font-display text-xl text-seal tabular-nums">{formatAvax(d.lockedShare, 3)}</dd></div>
                  <p className="text-xs text-ink-3">The released part was paid to {d.campaign.milestones.filter((m) => m.state === 'released').map((m) => m.destination.name).join(', ') || 'no one yet'} and cannot be returned by the contract.</p>
                </dl>
                <div className="flex flex-col gap-3">
                  <p className="text-sm text-ink-2">
                    A milestone is frozen, but a refund has not been triggered for this campaign. What happens after a freeze (new evidence and a
                    new vote, an admin review, or refunds) has not been decided yet.
                  </p>
                  <SimulatedAction disabled disabledReason="Not available: no refund has been triggered for this campaign." call="refund(campaignId)">
                    Claim {formatAvax(d.lockedShare, 3)}
                  </SimulatedAction>
                </div>
              </div>
            </Panel>
          ))}
        </div>
      )}

      <section className="mt-12">
        <h2 className="mb-4 font-display text-2xl text-ink">How refunds work</h2>
        <RefundSplit />
        <Link to="/how-it-works#refunds" className="mt-4 inline-block text-sm font-medium text-amanat underline underline-offset-2">Full explanation</Link>
      </section>
    </>
  )
}
