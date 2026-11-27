import { Link } from 'react-router'
import { ShieldCheck, Snowflake, ClipboardCheck } from 'lucide-react'
import useAsync from '../../lib/useAsync.js'
import { getApplications, getFrozenCases, getAuditQueue, getActivity } from '../../services/portal.js'
import { getPlatformStats } from '../../services/index.js'
import { formatAvax } from '../../lib/format.js'
import { PageHeader, StatGrid, Panel } from '../../components/app/Portal.jsx'
import { LoadingState } from '../../components/ui/States.jsx'
import ActivityList from './ActivityList.jsx'

export default function AdminOverview() {
  const stats = useAsync(getPlatformStats, [])
  const apps = useAsync(getApplications, [])
  const frozen = useAsync(getFrozenCases, [])
  const audits = useAsync(getAuditQueue, [])
  const act = useAsync(getActivity, [])

  if ([stats, apps, frozen, audits, act].some((x) => x.loading)) return <LoadingState rows={5} />
  const s = stats.data
  const pendingAudits = audits.data.filter((c) => c.audit?.status !== 'audit_passed').length

  const queues = [
    ['/admin/verification', 'Applications to review', apps.data.length, ShieldCheck],
    ['/admin/frozen', 'Frozen cases', frozen.data.length, Snowflake],
    ['/admin/campaigns', 'Completed campaigns awaiting audit', pendingAudits, ClipboardCheck],
  ]

  return (
    <>
      <PageHeader kicker="Administrator" title="Platform overview">
        Admins verify organisations and review cases. They cannot hold or move donor funds.
      </PageHeader>

      <StatGrid
        items={[
          ['Raised', formatAvax(s.raised, 1)],
          ['Locked in contract', formatAvax(s.locked, 1)],
          ['Released', formatAvax(s.released, 1)],
          ['Verified organisations', s.verifiedOrgs],
        ]}
      />

      <ul className="mt-8 grid gap-4 md:grid-cols-3">
        {queues.map(([to, label, n, Icon]) => (
          <li key={to}>
            <Link to={to} className="flex items-center gap-4 rounded-lg border border-line bg-paper-raised p-5 hover:border-line-strong hover:shadow-1">
              <Icon className="size-6 text-ink-3" aria-hidden="true" />
              <span className="flex-1 text-sm text-ink-2">{label}</span>
              <span className={`font-display text-3xl tabular-nums ${n ? 'text-ink' : 'text-ink-3'}`}>{n}</span>
            </Link>
          </li>
        ))}
      </ul>

      <Panel className="mt-8" title="Recent activity" action={<Link to="/admin/activity" className="text-sm font-semibold text-amanat">All activity</Link>}>
        <ActivityList events={act.data.slice(0, 6)} />
      </Panel>
    </>
  )
}
