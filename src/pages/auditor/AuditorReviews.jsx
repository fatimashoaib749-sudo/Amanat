import { Link } from 'react-router'
import useAsync from '../../lib/useAsync.js'
import { getAuditQueue } from '../../services/portal.js'
import { formatAvax } from '../../lib/format.js'
import { PageHeader, Table } from '../../components/app/Portal.jsx'
import StatusBadge from '../../components/ui/StatusBadge.jsx'
import { LoadingState, ErrorState, EmptyState } from '../../components/ui/States.jsx'

export default function AuditorReviews() {
  const { data, loading, error, retry } = useAsync(getAuditQueue, [])
  return (
    <>
      <PageHeader kicker="Auditor" title="Review queue">Completed campaigns and where each audit stands.</PageHeader>
      {loading ? <LoadingState rows={3} /> : error ? <ErrorState onRetry={retry}>The queue could not be loaded.</ErrorState> : data.length === 0 ? (
        <EmptyState title="No completed campaigns yet" />
      ) : (
        <Table caption="Audit queue" minWidth="48rem" head={['Campaign', { label: 'Released', right: true }, 'Assigned to', 'Audit']}>
          {data.map((c) => (
            <tr key={c.id}>
              <td className="px-4 py-3"><Link to={`/auditor/reviews/${c.id}`} className="font-medium text-ink hover:underline">{c.title}</Link><p className="text-xs text-ink-3">{c.org.name}</p></td>
              <td className="px-4 py-3 text-right tabular-nums">{formatAvax(c.money.released)}</td>
              <td className="px-4 py-3 text-ink-2">{c.assignment?.assignedTo === 'demo-auditor' ? 'You' : c.assignment?.assignedTo ?? 'Unassigned'}</td>
              <td className="px-4 py-3"><StatusBadge status={c.audit.status} size="sm" /></td>
            </tr>
          ))}
        </Table>
      )}
    </>
  )
}
