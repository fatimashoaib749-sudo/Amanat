import { useId, useState } from 'react'
import { Link, useParams } from 'react-router'
import { CheckCircle2, AlertTriangle } from 'lucide-react'
import useAsync from '../../lib/useAsync.js'
import { getAuditCase } from '../../services/portal.js'
import { formatAvax } from '../../lib/format.js'
import { PageHeader, Panel, SimulatedAction, Table } from '../../components/app/Portal.jsx'
import StatusBadge from '../../components/ui/StatusBadge.jsx'
import HashChip from '../../components/ui/HashChip.jsx'
import Button from '../../components/ui/Button.jsx'
import { LoadingState, ErrorState, EmptyState } from '../../components/ui/States.jsx'

export default function AuditorReview() {
  const { id } = useParams()
  const fid = useId()
  const { data: c, loading, error, retry } = useAsync(() => getAuditCase(id), [id])
  const [reviewed, setReviewed] = useState({})
  const [findings, setFindings] = useState([])
  const [draft, setDraft] = useState({ text: '', severity: 'minor' })

  if (loading) return <LoadingState rows={5} />
  if (error) return <ErrorState onRetry={retry}>This case could not be loaded.</ErrorState>
  if (!c) return <EmptyState level={1} title="Not in the audit queue" action={<Button as={Link} to="/auditor/reviews" size="sm">Review queue</Button>}>Only completed campaigns can be audited.</EmptyState>

  const mine = c.assignment?.assignedTo === 'demo-auditor'
  const signed = c.audit.status === 'audit_passed'
  const totalAllocated = c.milestones.reduce((a, m) => a + m.amount, 0)
  const allReviewed = c.milestones.every((m) => reviewed[m.index])

  return (
    <>
      <PageHeader back={['/auditor/reviews', 'Review queue']} kicker="Audit workspace" title={c.title}
        actions={<div className="flex gap-2"><StatusBadge status="campaign_completed" size="sm" /><StatusBadge status={c.audit.status} size="sm" /></div>}>
        {c.org.name} · {c.donors} donors · assigned to {mine ? 'you' : c.assignment?.assignedTo}
      </PageHeader>

      {!mine && <p className="mb-6 rounded-md border border-dashed border-line-strong p-3 text-sm text-ink-2">This audit is assigned to someone else, so you can view it but not change it.</p>}

      <Panel title="1 · Reconcile payments">
        <div className="mb-4 flex flex-wrap gap-6 text-sm">
          <span>Raised <strong className="tabular-nums text-ink">{formatAvax(c.money.raised)}</strong></span>
          <span>Allocated <strong className="tabular-nums text-ink">{formatAvax(totalAllocated)}</strong></span>
          <span>Released <strong className="tabular-nums text-ink">{formatAvax(c.money.released)}</strong></span>
          <span className={c.money.raised - c.money.released === c.money.locked ? 'text-attested' : 'text-alert'}>
            {c.money.raised - c.money.released === c.money.locked ? 'Raised − released matches locked balance' : 'Balance mismatch'}
          </span>
        </div>
        <Table caption="Milestone reconciliation" minWidth="58rem" head={['Milestone', { label: 'Allocated', right: true }, 'Release transaction', 'Evidence', 'Evidence reviewed']}>
          {c.milestones.map((m) => (
            <tr key={m.index} className="align-top">
              <td className="px-4 py-3"><span className="font-medium text-ink">{m.index}. {m.title}</span><p className="text-xs text-ink-3">→ {m.destination.name}</p></td>
              <td className="px-4 py-3 text-right tabular-nums">{formatAvax(m.amount)}</td>
              <td className="px-4 py-3">{m.releaseTx ? <div className="flex flex-col gap-1"><HashChip value={m.releaseTx} sample /><span className="text-xs text-ink-3">{m.releasedAt}</span></div> : <span className="text-ink-3">Not released</span>}</td>
              <td className="px-4 py-3">{m.proof ? <div className="flex flex-col gap-1"><span className="text-ink-2">{m.proof.label}</span><HashChip value={m.proof.hash} sample /></div> : <span className="text-alert">None</span>}</td>
              <td className="px-4 py-3">
                {signed ? <StatusBadge status="evidence_reviewed" size="sm" /> : (
                  <label className="inline-flex items-center gap-2">
                    <input type="checkbox" disabled={!mine} checked={!!reviewed[m.index]} onChange={(e) => setReviewed({ ...reviewed, [m.index]: e.target.checked })} className="size-4 accent-[var(--attested)]" />
                    <span className="text-ink-2">{reviewed[m.index] ? 'Reviewed' : 'Mark reviewed'}</span>
                  </label>
                )}
              </td>
            </tr>
          ))}
        </Table>
        <p className="mt-3 text-xs text-ink-3">Ticking “reviewed” records your own check of the evidence file. It does not change anything on chain.</p>
      </Panel>

      <Panel className="mt-6" title="2 · Findings">
        {signed ? (
          <p className="inline-flex items-center gap-2 text-sm text-ink-2"><CheckCircle2 className="size-4 text-attested" aria-hidden="true" /> {c.audit.report} No findings were recorded.</p>
        ) : (
          <div className="flex flex-col gap-4">
            {findings.length === 0 ? <p className="text-sm text-ink-3">No findings recorded in this session.</p> : (
              <ul className="flex flex-col gap-2">
                {findings.map((f, i) => (
                  <li key={i} className="flex gap-2 rounded-md border border-alert bg-alert-soft p-3 text-sm text-ink">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0 text-alert" aria-hidden="true" />
                    <span><strong className="capitalize">{f.severity}:</strong> {f.text}</span>
                  </li>
                ))}
              </ul>
            )}
            {mine && (
              <form className="grid gap-3 sm:grid-cols-[1fr_10rem_auto] sm:items-end" onSubmit={(e) => { e.preventDefault(); if (draft.text.trim()) { setFindings([...findings, draft]); setDraft({ text: '', severity: 'minor' }) } }}>
                <label htmlFor={`${fid}-t`} className="flex flex-col gap-1.5 text-sm"><span className="font-medium text-ink">New finding</span>
                  <input id={`${fid}-t`} value={draft.text} onChange={(e) => setDraft({ ...draft, text: e.target.value })} placeholder="e.g. Invoice total differs from released amount"
                    className="h-11 rounded-[var(--radius-seal)] border border-line-strong bg-paper px-3 text-ink" /></label>
                <label htmlFor={`${fid}-s`} className="flex flex-col gap-1.5 text-sm"><span className="font-medium text-ink">Severity</span>
                  <select id={`${fid}-s`} value={draft.severity} onChange={(e) => setDraft({ ...draft, severity: e.target.value })} className="h-11 rounded-[var(--radius-seal)] border border-line-strong bg-paper px-3 text-ink">
                    <option value="minor">Minor</option><option value="major">Major</option>
                  </select></label>
                <Button type="submit" variant="secondary" disabled={!draft.text.trim()}>Add finding</Button>
              </form>
            )}
            <p className="text-xs text-ink-3">Findings in this demo are kept only on this page and disappear when you leave.</p>
          </div>
        )}
      </Panel>

      {!signed && mine && (
        <Panel className="mt-6" title="3 · Sign off">
          <div className="flex flex-col gap-4">
            <p className="text-sm text-ink-2">
              Signing off publishes your result on the campaign page as “Audit passed” or “Audit findings need attention”, with your name. It is
              recorded off chain as a human attestation.
            </p>
            <div className="flex flex-wrap gap-4">
              <SimulatedAction
                disabled={!allReviewed || findings.length > 0}
                disabledReason={!allReviewed ? 'Review the evidence for every milestone first.' : findings.length ? 'There are open findings; publish them instead.' : undefined}
                effect="This would publish “Audit passed” for this campaign."
              >
                Sign off: audit passed
              </SimulatedAction>
              <SimulatedAction
                variant="danger"
                disabled={findings.length === 0}
                disabledReason={findings.length === 0 ? 'Add at least one finding first.' : undefined}
                effect={`This would publish “Audit findings need attention” with ${findings.length} finding${findings.length === 1 ? '' : 's'}.`}
              >
                Publish findings
              </SimulatedAction>
            </div>
          </div>
        </Panel>
      )}
    </>
  )
}
