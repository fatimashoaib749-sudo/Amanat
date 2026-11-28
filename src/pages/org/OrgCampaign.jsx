import { useId, useState } from 'react'
import { Link, useParams } from 'react-router'
import useAsync from '../../lib/useAsync.js'
import { useSession } from '../../auth/session.jsx'
import { getOrgCampaign } from '../../services/portal.js'
import { useCurrency } from '../../currency/currency.jsx'
import { PageHeader, StatGrid, Panel, SimulatedAction } from '../../components/app/Portal.jsx'
import FileFingerprint from '../../components/app/FileFingerprint.jsx'
import StatusBadge from '../../components/ui/StatusBadge.jsx'
import HashChip from '../../components/ui/HashChip.jsx'
import Button from '../../components/ui/Button.jsx'
import { LoadingState, ErrorState, EmptyState } from '../../components/ui/States.jsx'
import { nextStep } from './nextStep.js'

function EvidenceForm({ campaignId, m }) {
  const id = useId()
  const [hash, setHash] = useState('')
  const [label, setLabel] = useState('')
  return (
    <div className="flex flex-col gap-4 rounded-md border border-line bg-paper p-4">
      <h4 className="font-semibold text-ink">Submit evidence for milestone {m.index}</h4>
      <FileFingerprint onHash={(h) => setHash(h)} />
      <label htmlFor={`${id}-label`} className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium text-ink">Short description</span>
        <input id={`${id}-label`} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Invoice #A-1203 for 500 ration packs"
          className="h-11 rounded-[var(--radius-seal)] border border-line-strong bg-paper-raised px-3 text-ink" />
      </label>
      <SimulatedAction
        disabled={!hash || !label.trim()}
        disabledReason={!hash ? 'Choose a file to continue.' : !label.trim() ? 'Add a short description.' : undefined}
        call={`submitProof("${campaignId}", ${m.index}, ${hash ? hash.slice(0, 10) + '…' : 'hash'})`}
        effect="Starts the objection window and records the file fingerprint on chain."
      >
        Submit evidence
      </SimulatedAction>
    </div>
  )
}

export default function OrgCampaign() {
  const { formatMoney } = useCurrency()
  const { id } = useParams()
  const { role } = useSession()
  const { data: c, loading, error, retry } = useAsync(() => getOrgCampaign(role.orgId, id), [role.orgId, id])

  if (loading) return <LoadingState rows={5} />
  if (error) return <ErrorState onRetry={retry}>This campaign could not be loaded.</ErrorState>
  if (!c?.org) return <EmptyState level={1} title="Campaign not found" action={<Button as={Link} to="/org/campaigns" size="sm">Your campaigns</Button>}>It may belong to another organisation.</EmptyState>

  const milestones = Array.isArray(c.milestones) ? c.milestones : []

  return (
    <>
      <PageHeader back={['/org/campaigns', 'Campaigns']} kicker="Manage campaign" title={c.title}
        actions={<Button as={Link} to={`/campaigns/${c.id}`} variant="secondary" size="sm">View public page</Button>}>
        Created {c.createdAt} · {c.donors} donors
      </PageHeader>

      <StatGrid items={[['Raised', formatMoney(c.money?.raised)], ['Locked', formatMoney(c.money?.locked)], ['Released', formatMoney(c.money?.released)], ['Goal', formatMoney(c.goal)]]} />

      <h2 className="mt-10 mb-4 font-display text-2xl text-ink">Milestones</h2>
      <p className="mb-6 max-w-3xl text-sm text-ink-2">Each milestone pays its destination directly after evidence is accepted.</p>
      <ol className="flex flex-col gap-5">
        {milestones.map((m, i) => {
          const end = m.objectionEnds ? new Date(m.objectionEnds.replace(' ', 'T')) : null
          const windowClosed = !end || Number.isNaN(end.getTime()) || end <= new Date()
          return (
            <li key={m.index}>
              <Panel
                title={<span>Milestone {m.index}: {m.title}</span>}
                action={<StatusBadge status={m.state === 'objection_open' ? 'objection_open' : m.state} size="sm" />}
              >
                <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
                  <dl className="flex flex-col gap-3 text-sm">
                    <div><dt className="text-ink-3">Amount</dt><dd className="font-display text-xl text-ink">{formatMoney(m.amount)}</dd>
                      <dd className="text-xs text-ink-3">{m.state === 'released' ? 'Paid' : (c.money?.funding?.[i] ?? 0) >= m.amount ? 'Fully funded' : `Funded ${formatMoney(c.money?.funding?.[i])}`}</dd></div>
                    <div><dt className="text-ink-3">Destination</dt><dd className="text-ink">{m.destination?.name} ({m.destination?.type})</dd><dd className="mt-1"><HashChip kind="address" value={m.destination?.wallet} sample /></dd></div>
                    {m.proof && <div><dt className="text-ink-3">Evidence</dt><dd className="text-ink-2">{m.proof.label} · {m.proof.submittedAt}</dd><dd className="mt-1"><HashChip label="Fingerprint" value={m.proof.hash} sample /></dd></div>}
                    {m.releaseTx && <div><dt className="text-ink-3">Released</dt><dd className="text-ink-2">{m.releasedAt}</dd><dd className="mt-1"><HashChip value={m.releaseTx} sample /></dd></div>}
                  </dl>
                  <div className="flex flex-col gap-4">
                    {nextStep(m) && <p className="text-sm text-ink-2">{nextStep(m)}</p>}
                    {m.state === 'allocated' && <EvidenceForm campaignId={c.id} m={m} />}
                    {m.state === 'frozen' && (
                      <>
                        <p className="rounded-md border border-alert bg-alert-soft p-3 text-sm text-ink">{m.frozenNote}</p>
                        <EvidenceForm campaignId={c.id} m={m} />
                      </>
                    )}
                    {m.state === 'objection_open' && (
                      <SimulatedAction
                        disabled={!windowClosed}
                        disabledReason={!windowClosed ? `Available after ${m.objectionEnds}.` : undefined}
                        call={`releaseMilestone("${c.id}", ${m.index})`}
                        effect="Pays the milestone directly when freeze votes stay below the threshold."
                      >
                        Request release
                      </SimulatedAction>
                    )}
                    {m.state === 'released' && <p className="text-sm text-ink-2">Paid directly to {m.destination?.name}.</p>}
                  </div>
                </div>
              </Panel>
            </li>
          )
        })}
      </ol>

      <UpdateForm />
    </>
  )
}

function UpdateForm() {
  const id = useId()
  const [text, setText] = useState('')
  return (
    <section className="mt-10">
      <h2 className="mb-4 font-display text-2xl text-ink">Post an update</h2>
      <div className="flex flex-col gap-3 rounded-lg border border-line bg-paper-raised p-5">
        <label htmlFor={id} className="text-sm font-medium text-ink">Update for donors</label>
        <textarea id={id} rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. 200 packs handed over at Camp 2 today."
          className="rounded-[var(--radius-seal)] border border-line-strong bg-paper p-3 text-ink" />
        <p className="text-xs text-ink-3">Don’t include beneficiaries’ names.</p>
        <SimulatedAction disabled={!text.trim()} effect="Publishes your update on the campaign page.">Post update</SimulatedAction>
      </div>
    </section>
  )
}
