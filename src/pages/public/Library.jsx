import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Search, FileText, Table2, FileSearch, Link2, ShieldCheck, Megaphone, Download, ImageOff } from 'lucide-react'
import useAsync from '../../lib/useAsync.js'
import { getLibrary, RECORD_KINDS, csvFor } from '../../services/library.js'
import { downloadCsv } from '../../lib/csv.js'
import { DOMAINS } from '../../data/domains.js'
import StatusBadge from '../../components/ui/StatusBadge.jsx'
import HashChip from '../../components/ui/HashChip.jsx'
import Button from '../../components/ui/Button.jsx'
import { SampleTag } from '../../components/ui/Sample.jsx'
import { LoadingState, ErrorState, EmptyState } from '../../components/ui/States.jsx'

const KIND_ICON = { report: FileText, financial: Table2, evidence: FileSearch, transaction: Link2, audit: ShieldCheck, outcome: Megaphone }

/** Audit filters, kept distinct: completing a campaign is not passing an audit. */
const AUDIT_FILTERS = [
  ['', 'Any stage'],
  ['completed', 'Campaign completed'],
  ['audit_pending', 'Audit pending'],
  ['audit_in_progress', 'Audit in progress'],
  ['audit_done', 'Audit completed'],
  ['audit_passed', 'Audit passed'],
  ['audit_findings', 'Findings need attention'],
]

function auditMatch(c, f) {
  if (!f) return true
  if (f === 'completed') return c.status === 'completed'
  if (f === 'audit_done') return ['audit_passed', 'audit_findings'].includes(c.audit?.status)
  return c.audit?.status === f
}

function Record({ r }) {
  const Icon = KIND_ICON[r.kind]
  const c = r.campaign
  return (
    <li className="grid gap-4 p-5 sm:grid-cols-[2.5rem_1fr_auto]">
      <span className="flex size-10 items-center justify-center rounded-[var(--radius-seal)] bg-paper-sunken text-ink-2"><Icon className="size-5" aria-hidden="true" /></span>
      <div className="flex min-w-0 flex-col gap-1.5">
        <p className="text-xs font-medium uppercase tracking-wider text-ink-3">{RECORD_KINDS[r.kind]} · <span className="normal-case tracking-normal tabular-nums">{r.date}</span></p>
        <h3 className="font-semibold text-ink">{r.title}</h3>
        <p className="text-sm text-ink-2">{r.body}</p>
        <p className="text-sm text-ink-3"><Link to={`/campaigns/${c.id}`} className="hover:text-ink hover:underline">{c.title}</Link> · {c.org.name}</p>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          {r.review && <StatusBadge status={r.review} size="sm" />}
          {r.kind === 'audit' && <StatusBadge status={c.audit.status} size="sm" />}
          {r.hash && <HashChip label="Fingerprint" value={r.hash} sample />}
          {r.kind === 'evidence' && <span className="inline-flex items-center gap-1 text-xs text-ink-3"><ImageOff className="size-3.5" aria-hidden="true" /> File not stored yet (IPFS not connected)</span>}
        </div>
        {r.kind === 'audit' && (
          <p className="text-sm text-ink-2">Auditor: <span className="font-medium text-ink">{r.auditor}</span> · Findings: {r.findings.length ? r.findings.length : 'none recorded'}</p>
        )}
      </div>
      <div className="flex items-start gap-2 sm:flex-col sm:items-end">
        {r.download && (
          <Button size="sm" variant="secondary" onClick={() => downloadCsv(`SAMPLE-${c.id}-${r.download}.csv`, csvFor(r))}>
            <Download className="size-4" aria-hidden="true" /> CSV
          </Button>
        )}
        {r.tx && <Button as={Link} to={`/ledger/tx/${r.tx}`} size="sm" variant="quiet">Transaction</Button>}
      </div>
    </li>
  )
}

export default function Library() {
  const { data, loading, error, retry } = useAsync(getLibrary, [])
  const [q, setQ] = useState('')
  const [kind, setKind] = useState('')
  const [audit, setAudit] = useState('')
  const [campaign, setCampaign] = useState('')

  const campaigns = useMemo(() => [...new Map((data ?? []).map((r) => [r.campaign.id, r.campaign])).values()], [data])
  const list = (data ?? []).filter((r) => {
    const needle = q.trim().toLowerCase()
    return (!kind || r.kind === kind) && (!campaign || r.campaign.id === campaign) && auditMatch(r.campaign, audit) &&
      (!needle || [r.title, r.body, r.campaign.title, r.campaign.org.name, r.hash ?? '', r.tx ?? '', r.auditor ?? ''].some((s) => s.toLowerCase().includes(needle)))
  })

  const select = 'h-11 rounded-[var(--radius-seal)] border border-line-strong bg-paper-raised px-3 text-sm text-ink'

  return (
    <div className="mx-auto max-w-7xl px-4 pt-12 sm:px-6">
      <header className="max-w-3xl">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-thread-text">Transparency &amp; Impact Library</p>
        <h1 className="mt-3 font-display text-4xl leading-tight font-medium tracking-tight sm:text-5xl">Every record, in one place</h1>
        <p className="mt-4 text-lg text-ink-2">
          Campaign reports, financial records, evidence, transaction references, audit reports and project updates. Each record says who stands
          behind it: the contract, the organisation, or an auditor.
        </p>
      </header>

      <div className="mt-8 grid gap-3 border-y border-line py-4 md:grid-cols-[1fr_auto_auto_auto]">
        <label className="relative">
          <span className="sr-only">Search the library</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" aria-hidden="true" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search titles, organisations, hashes, auditors"
            className="h-11 w-full rounded-[var(--radius-seal)] border border-line-strong bg-paper-raised pr-3 pl-9 text-sm text-ink placeholder:text-ink-3" />
        </label>
        <label className="flex flex-col"><span className="sr-only">Record type</span>
          <select value={kind} onChange={(e) => setKind(e.target.value)} className={select}>
            <option value="">All record types</option>
            {Object.entries(RECORD_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="flex flex-col"><span className="sr-only">Campaign or audit stage</span>
          <select value={audit} onChange={(e) => setAudit(e.target.value)} className={select}>
            {AUDIT_FILTERS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="flex flex-col"><span className="sr-only">Campaign</span>
          <select value={campaign} onChange={(e) => setCampaign(e.target.value)} className={`${select} max-w-[16rem]`}>
            <option value="">All campaigns</option>
            {campaigns.map((c) => <option key={c.id} value={c.id}>{DOMAINS[c.domain].short}: {c.title}</option>)}
          </select>
        </label>
      </div>

      <div className="mt-6">
        {loading ? <LoadingState rows={6} label="Loading records" /> : error ? <ErrorState onRetry={retry}>The library could not be loaded.</ErrorState> : list.length === 0 ? (
          <EmptyState title="No records match">
            {audit === 'audit_findings' ? 'No published audit has findings that need attention.' : audit === 'audit_in_progress' ? 'No audit is in progress right now.' : 'Try another filter or search.'}
          </EmptyState>
        ) : (
          <>
            <p aria-live="polite" className="mb-3 flex flex-wrap items-center gap-2 text-sm text-ink-3">{list.length} record{list.length === 1 ? '' : 's'} <SampleTag /></p>
            <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-paper-raised">{list.map((r) => <Record key={r.id} r={r} />)}</ul>
          </>
        )}
      </div>

      <p className="mt-6 max-w-3xl text-sm text-ink-3">
        Downloads are generated in your browser from the sample data and are marked as sample in the file. Evidence files themselves will appear here
        once file storage (IPFS) is connected; today only their fingerprints exist.
      </p>
    </div>
  )
}
