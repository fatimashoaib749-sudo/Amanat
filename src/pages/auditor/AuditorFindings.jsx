import { Link } from 'react-router'
import useAsync from '../../lib/useAsync.js'
import { getAuditQueue } from '../../services/portal.js'
import { PageHeader, Panel } from '../../components/app/Portal.jsx'
import StatusBadge from '../../components/ui/StatusBadge.jsx'
import { LoadingState, ErrorState, EmptyState } from '../../components/ui/States.jsx'

export default function AuditorFindings() {
  const { data, loading, error, retry } = useAsync(getAuditQueue, [])
  if (loading) return <LoadingState rows={3} />
  if (error) return <ErrorState onRetry={retry}>Findings could not be loaded.</ErrorState>

  const open = data.filter((c) => c.audit.status === 'audit_findings')
  const closed = data.filter((c) => c.audit.status === 'audit_passed')

  return (
    <>
      <PageHeader kicker="Auditor" title="Findings">Issues recorded by auditors that organisations must address.</PageHeader>
      {open.length === 0 ? (
        <EmptyState title="No open findings">No published audit currently has findings that need attention.</EmptyState>
      ) : open.map((c) => <Panel key={c.id} title={c.title} action={<StatusBadge status="audit_findings" size="sm" />}>{c.audit.report}</Panel>)}

      <Panel className="mt-8" title="Completed audits">
        <ul className="flex flex-col gap-3">
          {closed.map((c) => (
            <li key={c.id} className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <Link to={`/auditor/reviews/${c.id}`} className="font-medium text-ink hover:underline">{c.title}</Link>
              <span className="flex items-center gap-3 text-sm text-ink-3">{c.audit.by} · {c.audit.completedOn} <StatusBadge status="audit_passed" size="sm" /></span>
            </li>
          ))}
        </ul>
      </Panel>
    </>
  )
}
