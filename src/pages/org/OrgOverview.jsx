import { Link } from 'react-router'
import { FilePlus2, ArrowRight } from 'lucide-react'
import useAsync from '../../lib/useAsync.js'
import { useSession } from '../../auth/session.jsx'
import { getOrgDashboard } from '../../services/portal.js'
import { useCurrency } from '../../currency/currency.jsx'
import { PageHeader, StatGrid, Panel } from '../../components/app/Portal.jsx'
import StatusBadge from '../../components/ui/StatusBadge.jsx'
import Button from '../../components/ui/Button.jsx'
import MoneyBar from '../../components/public/MoneyBar.jsx'
import { LoadingState, ErrorState, EmptyState } from '../../components/ui/States.jsx'
import { nextStep } from './nextStep.js'

export default function OrgOverview() {
  const { formatMoney } = useCurrency()
  const { role } = useSession()
  const { data, loading, error, retry } = useAsync(() => getOrgDashboard(role.orgId), [role.orgId])

  if (loading) return <LoadingState rows={4} />
  if (error) return <ErrorState onRetry={retry}>Your dashboard could not be loaded.</ErrorState>

  const org = data?.org
  const campaigns = Array.isArray(data?.campaigns) ? data.campaigns : []

  if (!org) {
    return (
      <>
        <PageHeader kicker="Organisation" title="Organisation" />
        <EmptyState level={1} title="Organisation not found">Your dashboard is unavailable.</EmptyState>
      </>
    )
  }

  const sum = (k) => campaigns.reduce((a, c) => a + (Number(c?.money?.[k]) || 0), 0)
  const todo = campaigns.flatMap((c) => (Array.isArray(c?.milestones) ? c.milestones : []).filter((m) => nextStep(m)).map((m) => ({ c, m })))

  return (
    <>
      <PageHeader
        kicker="Organisation"
        title={org.name}
        actions={<Button as={Link} to="/org/campaigns/new"><FilePlus2 className="size-4" aria-hidden="true" /> New campaign</Button>}
      >
        <span className="inline-flex flex-wrap items-center gap-2"><StatusBadge status={org.verification} size="sm" /> {org.city}, {org.province}</span>
      </PageHeader>

      <StatGrid
        items={[
          ['Raised', formatMoney(sum('raised'), 1)],
          ['Locked', formatMoney(sum('locked'), 1)],
          ['Released', formatMoney(sum('released'), 1)],
          ['Active campaigns', campaigns.filter((c) => c?.status === 'active').length],
        ]}
      />

      <div className="mt-8 grid gap-6 xl:grid-cols-[1fr_1fr]">
        <Panel title="Next steps">
          {todo.length === 0 ? <p className="text-sm text-ink-2">Nothing waiting on you.</p> : (
            <ul className="flex flex-col gap-4">
              {todo.map(({ c, m }) => (
                <li key={`${c.id}:${m.index}`} className="flex flex-col gap-1.5">
                  <Link to={`/org/campaigns/${c.id}`} className="font-medium text-ink hover:underline">Milestone {m.index}: {m.title}</Link>
                  <p className="text-sm text-ink-2">{nextStep(m)}</p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Campaigns" action={<Link to="/org/campaigns" className="inline-flex items-center gap-1 text-sm font-semibold text-amanat">All <ArrowRight className="size-4" aria-hidden="true" /></Link>}>
          {campaigns.length ? (
            <ul className="flex flex-col gap-5">
              {campaigns.map((c) => (
                <li key={c.id} className="flex flex-col gap-2">
                  <Link to={`/org/campaigns/${c.id}`} className="font-medium text-ink hover:underline">{c.title}</Link>
                  {c.money && <MoneyBar money={c.money} />}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-2">No campaigns yet.</p>
          )}
        </Panel>
      </div>
    </>
  )
}
