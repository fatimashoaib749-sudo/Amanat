import { Link } from 'react-router'
import useAsync from '../../lib/useAsync.js'
import { getDonorRefunds } from '../../services/portal.js'
import { useCurrency } from '../../currency/currency.jsx'
import { PageHeader, Panel, SimulatedAction } from '../../components/app/Portal.jsx'
import StatusBadge from '../../components/ui/StatusBadge.jsx'
import { LoadingState, ErrorState, EmptyState } from '../../components/ui/States.jsx'

export default function DonorRefunds() {
  const { formatMoney } = useCurrency()
  const { data, loading, error, retry } = useAsync(getDonorRefunds, [])
  const list = Array.isArray(data) ? data : []

  return (
    <>
      <PageHeader kicker="Donor" title="Refunds">
        Only locked funds are refundable; released funds cannot be recovered.{' '}
        <Link to="/documentation#refunds" className="font-medium text-amanat underline underline-offset-2">Refund policy</Link>
      </PageHeader>

      {loading ? <LoadingState rows={2} /> : error ? <ErrorState onRetry={retry}>Refund information could not be loaded.</ErrorState> : list.length === 0 ? (
        <EmptyState title="No refunds apply">None of the campaigns you gave to are frozen or cancelled.</EmptyState>
      ) : (
        <div className="flex flex-col gap-6">
          {list.map((d) => (
            <Panel key={d.id} title={d.campaign?.title ?? 'Campaign'} action={<StatusBadge status="frozen" size="sm" />}>
              <div className="grid gap-6 md:grid-cols-2">
                <dl className="flex flex-col gap-3 text-sm">
                  <div className="flex justify-between gap-4"><dt className="text-ink-2">You gave</dt><dd className="font-medium text-ink tabular-nums">{formatMoney(d.amount)}</dd></div>
                  <div className="flex justify-between gap-4"><dt className="text-ink-2">Already released</dt><dd className="font-medium text-ink tabular-nums">{formatMoney(d.releasedShare, 3)}</dd></div>
                  <div className="flex justify-between gap-4 border-t border-line pt-3"><dt className="text-ink-2">Still locked</dt><dd className="font-display text-xl text-seal tabular-nums">{formatMoney(d.lockedShare, 3)}</dd></div>
                </dl>
                <div className="flex flex-col gap-3">
                  <p className="text-sm text-ink-2">This campaign has frozen milestones. No refund has been triggered.</p>
                  <SimulatedAction disabled disabledReason="Refunds are not open for this campaign." call="refund(campaignId)">
                    Claim {formatMoney(d.lockedShare, 3)}
                  </SimulatedAction>
                </div>
              </div>
            </Panel>
          ))}
        </div>
      )}
    </>
  )
}
