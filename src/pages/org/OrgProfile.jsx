import useAsync from '../../lib/useAsync.js'
import { useSession } from '../../auth/session.jsx'
import { getOrgDashboard } from '../../services/portal.js'
import { PageHeader, Panel, SimulatedAction } from '../../components/app/Portal.jsx'
import StatusBadge from '../../components/ui/StatusBadge.jsx'
import HashChip from '../../components/ui/HashChip.jsx'
import { DOMAINS } from '../../data/domains.js'
import { LoadingState, ErrorState, EmptyState } from '../../components/ui/States.jsx'

export default function OrgProfile() {
  const { role } = useSession()
  const { data, loading, error, retry } = useAsync(() => getOrgDashboard(role.orgId), [role.orgId])

  if (loading) return <LoadingState rows={3} />
  if (error) return <ErrorState onRetry={retry}>Your profile could not be loaded.</ErrorState>

  const o = data?.org
  if (!o) {
    return (
      <>
        <PageHeader kicker="Organisation" title="Profile" />
        <EmptyState level={1} title="Profile not found">Your organisation profile is unavailable.</EmptyState>
      </>
    )
  }

  return (
    <>
      <PageHeader kicker="Organisation" title="Profile">Public details for donors.</PageHeader>
      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <Panel title="Public details">
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div className="sm:col-span-2"><dt className="text-ink-3">Name</dt><dd className="font-display text-xl text-ink">{o.name}</dd></div>
            <div><dt className="text-ink-3">Location</dt><dd className="text-ink">{o.city}, {o.province}</dd></div>
            <div><dt className="text-ink-3">Causes</dt><dd className="text-ink">{(o.domains ?? []).map((d) => DOMAINS[d]?.short).filter(Boolean).join(', ')}</dd></div>
            <div className="sm:col-span-2"><dt className="text-ink-3">About</dt><dd className="text-ink-2">{o.about}</dd></div>
          </dl>
          <div className="mt-6 border-t border-line pt-5">
            <SimulatedAction variant="secondary" effect="Sends your changes for re-verification.">Request changes</SimulatedAction>
          </div>
        </Panel>
        <Panel title="Verification">
          <div className="flex flex-col gap-4 text-sm">
            <StatusBadge status={o.verification} showSource />
            <p className="text-ink-2">Verified on {o.verifiedOn}. Documents stay private and off chain.</p>
            <div><p className="mb-1 text-ink-3">Organisation wallet</p><HashChip kind="address" value={o.wallet} sample /></div>
            <p className="text-xs text-ink-3">Used to sign campaign actions.</p>
          </div>
        </Panel>
      </div>
    </>
  )
}
