import { Link } from 'react-router'
import useAsync from '../../lib/useAsync.js'
import { getFrozenCases } from '../../services/portal.js'
import { formatAvax } from '../../lib/format.js'
import { PageHeader, Panel, SimulatedAction } from '../../components/app/Portal.jsx'
import StatusBadge from '../../components/ui/StatusBadge.jsx'
import HashChip from '../../components/ui/HashChip.jsx'
import { LoadingState, ErrorState, EmptyState } from '../../components/ui/States.jsx'

export default function AdminFrozen() {
  const { data, loading, error, retry } = useAsync(getFrozenCases, [])
  return (
    <>
      <PageHeader kicker="Administrator" title="Frozen cases">
        Milestones donors have frozen. Their funds stay locked in the contract; an admin cannot release or redirect them.
      </PageHeader>
      {loading ? <LoadingState rows={2} /> : error ? <ErrorState onRetry={retry}>Frozen cases could not be loaded.</ErrorState> : data.length === 0 ? (
        <EmptyState title="No frozen milestones" />
      ) : (
        data.map(({ campaign: c, milestone: m, tally }) => (
          <Panel key={c.id + m.index} title={`${c.title}: Milestone ${m.index}`} action={<StatusBadge status="frozen" size="sm" />}>
            <div className="grid gap-6 lg:grid-cols-2">
              <dl className="flex flex-col gap-3 text-sm">
                <div><dt className="text-ink-3">Organisation</dt><dd className="text-ink">{c.org.name}</dd></div>
                <div><dt className="text-ink-3">Locked for this milestone</dt><dd className="font-display text-xl text-seal">{formatAvax(m.amount)}</dd></div>
                <div><dt className="text-ink-3">Would have paid</dt><dd className="text-ink">{m.destination.name} ({m.destination.type})</dd></div>
                <div><dt className="text-ink-3">Evidence</dt><dd className="text-ink-2">{m.proof.label}</dd><dd className="mt-1"><HashChip value={m.proof.hash} sample /></dd></div>
                <div><dt className="text-ink-3">Freeze votes</dt><dd className="text-ink">{Math.round(tally * 100)}% of donated funds (example threshold 30%)</dd></div>
                <Link to={`/campaigns/${c.id}`} className="font-medium text-amanat underline underline-offset-2">Public campaign page</Link>
              </dl>
              <div className="flex flex-col gap-4">
                <p className="rounded-md border border-dashed border-line-strong p-3 text-sm text-ink-2">
                  <strong className="text-ink">Policy not decided.</strong> The planning discussed three ways forward after a freeze. Which ones Amanat
                  allows, and who triggers them, has not been decided, so all three are shown as options only.
                </p>
                <SimulatedAction variant="secondary" effect="This would ask the organisation to upload new evidence and open a new objection window.">Request new evidence and re-vote</SimulatedAction>
                <SimulatedAction variant="secondary" effect="This would send the case to an independent verifier for review.">Send for verifier review</SimulatedAction>
                <SimulatedAction variant="danger" effect="This would make this milestone’s locked funds claimable by donors through the contract’s refund() function. The exact trigger is not designed yet.">Open refunds</SimulatedAction>
              </div>
            </div>
          </Panel>
        ))
      )}
    </>
  )
}
