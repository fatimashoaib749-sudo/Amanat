import { Link } from 'react-router'
import { ArrowRight } from 'lucide-react'
import useAsync from '../../lib/useAsync.js'
import { getApplications, getFrozenCases, getActivity } from '../../services/portal.js'
import { getPlatformStats } from '../../services/index.js'
import { useCurrency } from '../../currency/currency.jsx'
import { PageHeader, StatGrid, Panel } from '../../components/app/Portal.jsx'
import { LoadingState, ErrorState } from '../../components/ui/States.jsx'
import ActivityList from './ActivityList.jsx'

export default function AdminOverview() {
  const { formatMoney } = useCurrency()
  const stats = useAsync(getPlatformStats, [])
  const apps = useAsync(getApplications, [])
  const frozen = useAsync(getFrozenCases, [])
  const act = useAsync(getActivity, [])

  const requests = [stats, apps, frozen, act]
  if (requests.some((x) => x.loading)) return <LoadingState rows={5} />
  const failed = requests.find((x) => x.error)
  if (failed) return <ErrorState onRetry={failed.retry}>This overview could not be loaded.</ErrorState>

  const s = stats.data ?? {}
  const appList = Array.isArray(apps.data) ? apps.data : []
  const frozenList = Array.isArray(frozen.data) ? frozen.data : []
  const events = Array.isArray(act.data) ? act.data : []
  const money = (v) => Number.isFinite(v) ? formatMoney(v, 1) : '—'
  const figure = (v) => Number.isFinite(v) ? v : '—'
  const actions = [
    ['/admin/verification', 'Review applications', appList.length],
    ['/admin/frozen', 'Frozen cases', frozenList.length],
    ['/admin/campaigns', 'Campaigns', null],
    ['/admin/roles', 'Role assignments', null],
  ]

  return (
    <>
      <PageHeader kicker="Administrator" title="Platform overview">
        Verify organisations, review cases and monitor activity.
      </PageHeader>

      <StatGrid
        items={[
          ['Raised', money(s.raised)],
          ['Locked in contract', money(s.locked)],
          ['Released', money(s.released)],
          ['Verified organisations', figure(s.verifiedOrgs)],
        ]}
      />

      <Panel className="mt-8" title="Admin actions">
        <ul className="grid gap-3 sm:grid-cols-2">
          {actions.map(([to, label, n]) => (
            <li key={to}>
              <Link to={to} className="flex items-center justify-between gap-3 rounded-md border border-line bg-paper p-4 hover:border-line-strong">
                <span className="text-sm text-ink">{label}</span>
                <span className="inline-flex items-center gap-2 text-sm text-ink-3">
                  {n !== null && <span className="font-display text-lg text-ink tabular-nums">{n}</span>}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel className="mt-8" title="Recent activity" action={<Link to="/admin/activity" className="text-sm font-semibold text-amanat">View all</Link>}>
        <ActivityList events={events.slice(0, 6)} />
      </Panel>
    </>
  )
}
