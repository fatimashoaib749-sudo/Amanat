import { Link } from 'react-router'
import useAsync from '../../lib/useAsync.js'
import { getAllCampaigns } from '../../services/portal.js'
import { formatAvax } from '../../lib/format.js'
import { PageHeader, Table, SimulatedAction } from '../../components/app/Portal.jsx'
import StatusBadge from '../../components/ui/StatusBadge.jsx'
import { LoadingState, ErrorState } from '../../components/ui/States.jsx'

export default function AdminCampaigns() {
  const { data, loading, error, retry } = useAsync(getAllCampaigns, [])
  return (
    <>
      <PageHeader kicker="Administrator" title="Campaigns">
        Flag a campaign that looks fake or misleading. Flagging marks it for review; it does not move or freeze any funds.
      </PageHeader>
      {loading ? <LoadingState rows={5} /> : error ? <ErrorState onRetry={retry}>Campaigns could not be loaded.</ErrorState> : (
        <Table caption="All campaigns" minWidth="56rem" head={['Campaign', 'Organisation', { label: 'Raised', right: true }, { label: 'Locked', right: true }, 'Status', 'Action']}>
          {data.map((c) => (
            <tr key={c.id} className="align-top">
              <td className="px-4 py-3"><Link to={`/campaigns/${c.id}`} className="font-medium text-ink hover:underline">{c.title}</Link></td>
              <td className="px-4 py-3 text-ink-2">{c.org.name}</td>
              <td className="px-4 py-3 text-right tabular-nums">{formatAvax(c.money.raised)}</td>
              <td className="px-4 py-3 text-right tabular-nums">{formatAvax(c.money.locked)}</td>
              <td className="px-4 py-3">
                <div className="flex flex-col items-start gap-1.5">
                  {c.status === 'completed' && <StatusBadge status="campaign_completed" size="sm" />}
                  {c.audit && <StatusBadge status={c.audit.status} size="sm" />}
                  {c.milestones.some((m) => m.state === 'frozen') && <StatusBadge status="frozen" size="sm" />}
                  {c.milestones.some((m) => m.state === 'objection_open') && <StatusBadge status="objection_open" size="sm" />}
                  {c.status === 'active' && !c.milestones.some((m) => ['frozen', 'objection_open'].includes(m.state)) && <span className="text-xs text-ink-3">Active</span>}
                </div>
              </td>
              <td className="px-4 py-3">
                <SimulatedAction size="sm" variant="secondary" effect="This would flag the campaign for review and show a notice to donors.">Flag</SimulatedAction>
              </td>
            </tr>
          ))}
        </Table>
      )}
    </>
  )
}
