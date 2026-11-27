import { Link } from 'react-router'
import useAsync from '../../lib/useAsync.js'
import { getAuditQueue } from '../../services/portal.js'
import { PageHeader, StatGrid, Panel } from '../../components/app/Portal.jsx'
import StatusBadge from '../../components/ui/StatusBadge.jsx'
import { LoadingState, ErrorState } from '../../components/ui/States.jsx'

export default function AuditorOverview() {
  const { data, loading, error, retry } = useAsync(getAuditQueue, [])
  if (loading) return <LoadingState rows={4} />
  if (error) return <ErrorState onRetry={retry}>The audit queue could not be loaded.</ErrorState>

  const count = (s) => data.filter((c) => c.audit?.status === s).length
  const mine = data.filter((c) => c.assignment?.assignedTo === 'demo-auditor')

  return (
    <>
      <PageHeader kicker="Auditor" title="Audit overview">
        Audits reconcile what the contract paid against the evidence organisations submitted. Your sign-off is a human judgement, recorded off
        chain, and is never implied by a completed campaign.
      </PageHeader>
      <StatGrid
        items={[
          ['Completed campaigns', data.length],
          ['Audit pending', count('audit_pending')],
          ['In progress', count('audit_in_progress')],
          ['Passed', count('audit_passed')],
        ]}
      />
      <Panel className="mt-8" title="Assigned to you">
        {mine.length === 0 ? <p className="text-sm text-ink-2">Nothing assigned to you.</p> : (
          <ul className="flex flex-col gap-4">
            {mine.map((c) => (
              <li key={c.id} className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <Link to={`/auditor/reviews/${c.id}`} className="font-medium text-ink hover:underline">{c.title}</Link>
                  <p className="text-sm text-ink-3">{c.org.name} · assigned {c.assignment.assignedOn}</p>
                </div>
                <div className="flex gap-2"><StatusBadge status="campaign_completed" size="sm" /><StatusBadge status={c.audit.status} size="sm" /></div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  )
}
