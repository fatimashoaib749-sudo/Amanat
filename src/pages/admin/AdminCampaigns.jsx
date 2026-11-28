import { Link } from 'react-router'
import useAsync from '../../lib/useAsync.js'
import { getAllCampaigns } from '../../services/portal.js'
import { useCurrency } from '../../currency/currency.jsx'
import { PageHeader, Table, SimulatedAction } from '../../components/app/Portal.jsx'
import StatusBadge from '../../components/ui/StatusBadge.jsx'
import { LoadingState, ErrorState, EmptyState } from '../../components/ui/States.jsx'

export default function AdminCampaigns() {
  const { formatMoney } = useCurrency()
  const { data, loading, error, retry } = useAsync(getAllCampaigns, [])
  const list = Array.isArray(data) ? data : []

  return (
    <>
      <PageHeader kicker="Administrator" title="Campaigns">Review campaigns and flag anything misleading.</PageHeader>
      {loading ? <LoadingState rows={5} /> : error ? <ErrorState onRetry={retry}>Campaigns could not be loaded.</ErrorState> : list.length === 0 ? (
        <EmptyState title="No campaigns" />
      ) : (
        <Table caption="All campaigns" minWidth="56rem" head={['Campaign', 'Organisation', { label: 'Raised', right: true }, { label: 'Locked', right: true }, 'Status', 'Action']}>
          {list.map((c) => {
            const milestones = Array.isArray(c.milestones) ? c.milestones : []
            return (
              <tr key={c.id} className="align-top">
                <td className="px-4 py-3"><Link to={`/campaigns/${c.id}`} className="font-medium text-ink hover:underline">{c.title}</Link></td>
                <td className="px-4 py-3 text-ink-2">{c.org?.name}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatMoney(c.money?.raised)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatMoney(c.money?.locked)}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-col items-start gap-1.5">
                    {c.status === 'completed' && <StatusBadge status="campaign_completed" size="sm" />}
                    {milestones.some((m) => m?.state === 'frozen') && <StatusBadge status="frozen" size="sm" />}
                    {milestones.some((m) => m?.state === 'objection_open') && <StatusBadge status="objection_open" size="sm" />}
                    {c.status === 'active' && !milestones.some((m) => ['frozen', 'objection_open'].includes(m?.state)) && <span className="text-xs text-ink-3">Active</span>}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <SimulatedAction size="sm" variant="secondary" effect="Flags the campaign for admin review.">Flag</SimulatedAction>
                </td>
              </tr>
            )
          })}
        </Table>
      )}
    </>
  )
}
