import useAsync from '../../lib/useAsync.js'
import { getRoleAssignments } from '../../services/portal.js'
import { ROLES } from '../../auth/roles.js'
import { PageHeader, Table, SimulatedAction } from '../../components/app/Portal.jsx'
import HashChip from '../../components/ui/HashChip.jsx'
import { LoadingState, ErrorState } from '../../components/ui/States.jsx'

export default function AdminRoles() {
  const { data, loading, error, retry } = useAsync(() => getRoleAssignments({ admin: ROLES.admin.wallet, auditor: ROLES.auditor.wallet }), [])
  return (
    <>
      <PageHeader kicker="Administrator" title="Roles" actions={<SimulatedAction size="sm" effect="This would open a form to assign the auditor role to a wallet.">Assign auditor</SimulatedAction>}>
        On Amanat, people are wallets. This lists the wallets that hold a special role. Donors need no role.
      </PageHeader>
      <p className="mb-6 max-w-3xl rounded-md border border-dashed border-line-strong p-3 text-sm text-ink-2">
        <strong className="text-ink">Not decided:</strong> whether admin powers sit with a single admin wallet or a multisig that needs several people
        to agree. Role changes would be recorded on chain either way.
      </p>
      {loading ? <LoadingState rows={4} /> : error ? <ErrorState onRetry={retry}>Roles could not be loaded.</ErrorState> : (
        <Table caption="Role assignments" minWidth="44rem" head={['Wallet', 'Role', 'Held by', '']}>
          {data.map((r) => (
            <tr key={r.wallet}>
              <td className="px-4 py-3"><HashChip kind="address" value={r.wallet} sample /></td>
              <td className="px-4 py-3 font-medium text-ink">{r.role}</td>
              <td className="px-4 py-3 text-ink-2">{r.holder}</td>
              <td className="px-4 py-3">{r.role !== 'Administrator' && <SimulatedAction size="sm" variant="quiet" effect="This would revoke this wallet’s role.">Revoke</SimulatedAction>}</td>
            </tr>
          ))}
        </Table>
      )}
    </>
  )
}
