import { Link } from 'react-router'
import { FilePlus2 } from 'lucide-react'
import useAsync from '../../lib/useAsync.js'
import { useSession } from '../../auth/session.jsx'
import { getOrgDashboard } from '../../services/portal.js'
import { useCurrency } from '../../currency/currency.jsx'
import { PageHeader, Table } from '../../components/app/Portal.jsx'
import StatusBadge from '../../components/ui/StatusBadge.jsx'
import Button from '../../components/ui/Button.jsx'
import { LoadingState, ErrorState, EmptyState } from '../../components/ui/States.jsx'

export default function OrgCampaigns() {
  const { formatMoney } = useCurrency()
  const { role } = useSession()
  const { data, loading, error, retry } = useAsync(() => getOrgDashboard(role.orgId), [role.orgId])
  const list = Array.isArray(data?.campaigns) ? data.campaigns : []

  return (
    <>
      <PageHeader kicker="Organisation" title="Campaigns" actions={<Button as={Link} to="/org/campaigns/new"><FilePlus2 className="size-4" aria-hidden="true" /> New campaign</Button>} />
      {loading ? <LoadingState rows={3} /> : error ? <ErrorState onRetry={retry}>Campaigns could not be loaded.</ErrorState> : list.length === 0 ? (
        <EmptyState title="No campaigns yet" action={<Button as={Link} to="/org/campaigns/new" size="sm">Create your first campaign</Button>} />
      ) : (
        <Table caption="Your campaigns" head={['Campaign', { label: 'Raised', right: true }, { label: 'Locked', right: true }, { label: 'Released', right: true }, 'Milestones']}>
          {list.map((c) => {
            const milestones = Array.isArray(c.milestones) ? c.milestones : []
            return (
              <tr key={c.id}>
                <td className="px-4 py-3">
                  <Link to={`/org/campaigns/${c.id}`} className="font-medium text-ink hover:underline">{c.title}</Link>
                  <div className="mt-1">{c.status === 'completed' ? <StatusBadge status="campaign_completed" size="sm" /> : <span className="text-xs text-ink-3">Active since {c.createdAt}</span>}</div>
                </td>
                <td className="px-4 py-3 text-right tabular-nums">{formatMoney(c.money?.raised)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatMoney(c.money?.locked)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatMoney(c.money?.released)}</td>
                <td className="px-4 py-3 text-ink-2">{milestones.filter((m) => m?.state === 'released').length} of {milestones.length} released</td>
              </tr>
            )
          })}
        </Table>
      )}
    </>
  )
}
