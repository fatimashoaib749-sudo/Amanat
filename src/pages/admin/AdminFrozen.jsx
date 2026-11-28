import { Link } from 'react-router'
import useAsync from '../../lib/useAsync.js'
import { getFrozenCases } from '../../services/portal.js'
import { useCurrency } from '../../currency/currency.jsx'
import { PageHeader, Panel, SimulatedAction } from '../../components/app/Portal.jsx'
import StatusBadge from '../../components/ui/StatusBadge.jsx'
import HashChip from '../../components/ui/HashChip.jsx'
import { LoadingState, ErrorState, EmptyState } from '../../components/ui/States.jsx'

export default function AdminFrozen() {
  const { formatMoney } = useCurrency()
  const { data, loading, error, retry } = useAsync(getFrozenCases, [])
  const list = Array.isArray(data) ? data : []

  return (
    <>
      <PageHeader kicker="Administrator" title="Frozen cases">Frozen milestones stay locked in the contract.</PageHeader>
      {loading ? <LoadingState rows={2} /> : error ? <ErrorState onRetry={retry}>Frozen cases could not be loaded.</ErrorState> : list.length === 0 ? (
        <EmptyState title="No frozen milestones" />
      ) : (
        <div className="flex flex-col gap-6">
          {list.map(({ campaign: c, milestone: m, tally }) => (
            <Panel key={`${c?.id}:${m?.index}`} title={`${c?.title}: Milestone ${m?.index}`} action={<StatusBadge status="frozen" size="sm" />}>
              <div className="grid gap-6 lg:grid-cols-2">
                <dl className="flex flex-col gap-3 text-sm">
                  <div><dt className="text-ink-3">Organisation</dt><dd className="text-ink">{c?.org?.name}</dd></div>
                  <div><dt className="text-ink-3">Locked for this milestone</dt><dd className="font-display text-xl text-seal">{formatMoney(m?.amount)}</dd></div>
                  <div><dt className="text-ink-3">Would have paid</dt><dd className="text-ink">{m?.destination?.name} ({m?.destination?.type})</dd></div>
                  <div><dt className="text-ink-3">Evidence</dt><dd className="text-ink-2">{m?.proof?.label}</dd><dd className="mt-1"><HashChip value={m?.proof?.hash} sample /></dd></div>
                  <div><dt className="text-ink-3">Freeze votes</dt><dd className="text-ink">{Math.round((Number(tally) || 0) * 100)}% of donated funds</dd></div>
                  <Link to={`/campaigns/${c?.id}`} className="font-medium text-amanat underline underline-offset-2">Public campaign page</Link>
                </dl>
                <div className="flex flex-col gap-4">
                  <SimulatedAction variant="secondary" effect="Requests corrected evidence and a new objection window.">Request new evidence</SimulatedAction>
                  <SimulatedAction variant="secondary" effect="Sends the case for admin review.">Escalate case</SimulatedAction>
                  <SimulatedAction variant="danger" effect="Makes the locked funds claimable by donors.">Open refunds</SimulatedAction>
                </div>
              </div>
            </Panel>
          ))}
        </div>
      )}
    </>
  )
}
