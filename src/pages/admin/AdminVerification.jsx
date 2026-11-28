import { useState } from 'react'
import { Link } from 'react-router'
import { CheckCircle2, CircleDashed, Lock } from 'lucide-react'
import useAsync from '../../lib/useAsync.js'
import { getApplications, getActivity } from '../../services/portal.js'
import { PageHeader, Panel, SimulatedAction } from '../../components/app/Portal.jsx'
import StatusBadge from '../../components/ui/StatusBadge.jsx'
import HashChip from '../../components/ui/HashChip.jsx'
import { DOMAINS } from '../../data/domains.js'
import { LoadingState, ErrorState, EmptyState } from '../../components/ui/States.jsx'

function Application({ a }) {
  const [checked, setChecked] = useState({})
  const docs = Array.isArray(a.docs) ? a.docs : []
  const missing = docs.filter((d) => d.state === 'missing')
  const allReviewed = docs.filter((d) => d.state === 'submitted').every((d) => checked[d.name])

  return (
    <Panel title={a.name} action={<StatusBadge status="org_pending" size="sm" />}>
      <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <dl className="flex flex-col gap-3 text-sm">
          <div><dt className="text-ink-3">Applied</dt><dd className="text-ink">{a.joined}</dd></div>
          <div><dt className="text-ink-3">Location</dt><dd className="text-ink">{a.city}, {a.province}</dd></div>
          <div><dt className="text-ink-3">Causes</dt><dd className="text-ink">{(a.domains ?? []).map((d) => DOMAINS[d]?.short).filter(Boolean).join(', ')}</dd></div>
          <div><dt className="mb-1 text-ink-3">Wallet</dt><dd><HashChip kind="address" value={a.wallet} sample /></dd></div>
          <div><dt className="text-ink-3">About</dt><dd className="text-ink-2">{a.about}</dd></div>
        </dl>
        <div className="flex flex-col gap-4">
          <fieldset>
            <legend className="mb-3 inline-flex items-center gap-2 text-sm font-semibold text-ink"><Lock className="size-4 text-ink-3" aria-hidden="true" /> Documents (private, never on chain)</legend>
            <ul className="flex flex-col gap-2">
              {docs.map((d) => (
                <li key={d.name} className="flex items-start gap-3 rounded-md border border-line bg-paper p-3 text-sm">
                  {d.state === 'missing' ? (
                    <CircleDashed className="mt-0.5 size-4 shrink-0 text-alert" aria-hidden="true" />
                  ) : (
                    <input type="checkbox" id={`${a.id}-${d.name}`} checked={!!checked[d.name]} onChange={(e) => setChecked({ ...checked, [d.name]: e.target.checked })} className="mt-0.5 size-4 accent-[var(--amanat)]" />
                  )}
                  <label htmlFor={`${a.id}-${d.name}`} className="flex-1">
                    <span className="text-ink">{d.name}</span>
                    <span className={`ml-2 text-xs ${d.state === 'missing' ? 'font-medium text-alert' : 'text-ink-3'}`}>{d.state === 'missing' ? 'Missing' : 'Submitted'}</span>
                    {d.note && <span className="block text-xs text-ink-3">{d.note}</span>}
                  </label>
                  {checked[d.name] && <CheckCircle2 className="size-4 text-attested" aria-label="Reviewed" />}
                </li>
              ))}
            </ul>
          </fieldset>
          <div className="flex flex-wrap gap-4">
            <SimulatedAction
              disabled={missing.length > 0 || !allReviewed}
              disabledReason={missing.length ? `Missing: ${missing.map((d) => d.name.toLowerCase()).join(', ')}.` : !allReviewed ? 'Tick each document after reviewing.' : undefined}
              call="approveOrg(wallet)"
              effect="Approves the organisation and allows campaigns."
            >
              Approve
            </SimulatedAction>
            <SimulatedAction variant="secondary" effect="Requests the missing documents.">Request documents</SimulatedAction>
            <SimulatedAction variant="danger" effect="Rejects the application.">Reject</SimulatedAction>
          </div>
        </div>
      </div>
    </Panel>
  )
}

export default function AdminVerification() {
  const apps = useAsync(getApplications, [])
  const act = useAsync(getActivity, [])
  const verified = (Array.isArray(act.data) ? act.data : []).filter((e) => e.kind === 'Organisation verified')

  return (
    <>
      <PageHeader kicker="Administrator" title="Verification">Review documents before an organisation can raise funds.</PageHeader>
      {apps.loading ? <LoadingState rows={3} /> : apps.error ? <ErrorState onRetry={apps.retry}>Applications could not be loaded.</ErrorState> : !Array.isArray(apps.data) || apps.data.length === 0 ? (
        <EmptyState title="No applications waiting" />
      ) : (
        <div className="flex flex-col gap-6">{apps.data.map((a) => <Application key={a.id} a={a} />)}</div>
      )}

      {!act.loading && !act.error && (
        <Panel className="mt-10" title="Recently verified" action={<Link to="/admin/activity" className="text-sm font-semibold text-amanat">All activity</Link>}>
          {verified.length ? (
            <ul className="flex flex-col gap-2 text-sm">
              {verified.map((e, i) => (
                <li key={`${e.who}:${e.at}:${i}`} className="flex justify-between gap-4"><span className="text-ink">{e.who}</span><span className="text-ink-3 tabular-nums">{e.at}</span></li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-2">No recent verifications.</p>
          )}
        </Panel>
      )}
    </>
  )
}
