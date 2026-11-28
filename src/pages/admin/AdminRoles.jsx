import useAsync from '../../lib/useAsync.js'
import { getRoleAssignments } from '../../services/portal.js'
import { ROLES } from '../../auth/roles.js'
import { PageHeader, Table, SimulatedAction } from '../../components/app/Portal.jsx'
import HashChip from '../../components/ui/HashChip.jsx'
import { LoadingState, ErrorState, EmptyState } from '../../components/ui/States.jsx'

export default function AdminRoles() {
  const { data, loading, error, retry } = useAsync(() => getRoleAssignments({ admin: ROLES.admin.wallet }), [])
  const roles = Array.isArray(data) ? data : []

  return (
    <>
      <PageHeader kicker="Administrator" title="Roles" actions={<SimulatedAction size="sm" effect="Opens the role assignment form.">Assign role</SimulatedAction>}>
        Wallets that hold platform roles.
      </PageHeader>
      {loading ? <LoadingState rows={4} /> : error ? <ErrorState onRetry={retry}>Roles could not be loaded.</ErrorState> : roles.length === 0 ? (
        <EmptyState title="No roles assigned" />
      ) : (
        <Table caption="Role assignments" minWidth="44rem" head={['Wallet', 'Role', 'Held by', 'Action']}>
          {roles.map((r) => (
            <tr key={r.wallet}>
              <td className="px-4 py-3"><HashChip kind="address" value={r.wallet} sample /></td>
              <td className="px-4 py-3 font-medium text-ink">{r.role}</td>
              <td className="px-4 py-3 text-ink-2">{r.holder}</td>
              <td className="px-4 py-3">{r.role !== 'Administrator' && <SimulatedAction size="sm" variant="quiet" effect="Revokes this wallet’s role.">Revoke</SimulatedAction>}</td>
            </tr>
          ))}
        </Table>
      )}
    </>
  )
}
