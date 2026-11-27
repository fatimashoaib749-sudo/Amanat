import { useSearchParams } from 'react-router'
import { Search } from 'lucide-react'
import useAsync from '../../lib/useAsync.js'
import { getCampaigns } from '../../services/index.js'
import { DOMAIN_LIST } from '../../data/domains.js'
import CampaignRow from '../../components/public/CampaignRow.jsx'
import { LoadingState, ErrorState, EmptyState } from '../../components/ui/States.jsx'
import Button from '../../components/ui/Button.jsx'

const STATUS = [
  ['active', 'Raising now'],
  ['completed', 'Completed'],
  ['', 'All'],
]

function Chip({ on, children, ...props }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
        on ? 'border-ink bg-ink text-paper' : 'border-line-strong bg-paper-raised text-ink-2 hover:border-ink-2 hover:text-ink'
      }`}
      {...props}
    >
      {children}
    </button>
  )
}

export default function Campaigns() {
  const [params, setParams] = useSearchParams()
  const domain = params.get('domain') || ''
  const status = params.get('status') ?? 'active'
  const q = params.get('q') || ''

  const set = (k, v) => {
    const next = new URLSearchParams(params)
    if (v) next.set(k, v)
    else if (k === 'status') next.set(k, '')
    else next.delete(k)
    setParams(next, { replace: true })
  }

  const { data, loading, error, retry } = useAsync(() => getCampaigns({ domain: domain || undefined, status: status || undefined }), [domain, status])
  const needle = q.trim().toLowerCase()
  const list = (data ?? []).filter(
    (c) => !needle || [c.title, c.org.name, c.place.district, c.place.province].some((s) => s.toLowerCase().includes(needle)),
  )

  return (
    <div className="mx-auto max-w-7xl px-4 pt-12 sm:px-6">
      <header className="max-w-3xl">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-thread-text">Campaigns</p>
        <h1 className="mt-3 font-display text-4xl leading-tight font-medium tracking-tight sm:text-5xl">Give to work you can follow</h1>
        <p className="mt-4 text-lg text-ink-2">Every campaign is run by a verified organisation and paid out milestone by milestone, directly to where the work happens.</p>
      </header>

      <div className="mt-10 flex flex-col gap-5 border-y border-line py-5">
        <div className="flex flex-col gap-2">
          <span id="domain-label" className="text-xs font-semibold uppercase tracking-wider text-ink-3">Cause</span>
          <div role="group" aria-labelledby="domain-label" className="flex flex-wrap gap-2">
            <Chip on={!domain} onClick={() => set('domain', '')}>All causes</Chip>
            {DOMAIN_LIST.map((d) => (
              <Chip key={d.id} on={domain === d.id} disabled={d.comingSoon} onClick={() => set('domain', d.id)}>
                <d.Icon className="size-4" aria-hidden="true" />
                {d.short}
                {d.comingSoon && <span className="text-xs font-normal">· coming soon</span>}
              </Chip>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-2">
            <span id="status-label" className="text-xs font-semibold uppercase tracking-wider text-ink-3">Status</span>
            <div role="group" aria-labelledby="status-label" className="flex flex-wrap gap-2">
              {STATUS.map(([v, l]) => <Chip key={l} on={status === v} onClick={() => set('status', v)}>{l}</Chip>)}
            </div>
          </div>
          <label className="relative block sm:w-80">
            <span className="sr-only">Search campaigns</span>
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" aria-hidden="true" />
            <input
              type="search"
              value={q}
              onChange={(e) => set('q', e.target.value)}
              placeholder="Search by title, organisation or district"
              className="h-11 w-full rounded-[var(--radius-seal)] border border-line-strong bg-paper-raised pr-3 pl-9 text-[0.9375rem] text-ink placeholder:text-ink-3"
            />
          </label>
        </div>
      </div>

      <div className="mt-8">
        {loading ? (
          <LoadingState rows={4} label="Loading campaigns" />
        ) : error ? (
          <ErrorState onRetry={retry}>Campaigns could not be loaded.</ErrorState>
        ) : list.length === 0 ? (
          <EmptyState title="No campaigns match" action={<Button size="sm" variant="secondary" onClick={() => setParams({}, { replace: true })}>Clear filters</Button>}>
            Try another cause or status, or clear your search.
          </EmptyState>
        ) : (
          <>
            <p aria-live="polite" className="mb-4 text-sm text-ink-3">{list.length} campaign{list.length === 1 ? '' : 's'}</p>
            <div className="grid gap-5">{list.map((c) => <CampaignRow key={c.id} campaign={c} />)}</div>
          </>
        )}
      </div>
    </div>
  )
}
