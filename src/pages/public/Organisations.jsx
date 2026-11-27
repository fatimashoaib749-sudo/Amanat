import { useState } from 'react'
import { Link } from 'react-router'
import { MapPin, BadgeCheck } from 'lucide-react'
import useAsync from '../../lib/useAsync.js'
import { getOrganisations, getCampaigns } from '../../services/index.js'
import OrgNetwork from '../../components/chain/OrgNetwork.jsx'
import { DOMAINS } from '../../data/domains.js'
import StatusBadge from '../../components/ui/StatusBadge.jsx'
import { LoadingState, ErrorState, EmptyState } from '../../components/ui/States.jsx'

const FILTERS = [
  ['', 'All'],
  ['org_verified', 'Verified'],
  ['org_pending', 'Verification pending'],
]

export default function Organisations() {
  const [filter, setFilter] = useState('')
  const { data, loading, error, retry } = useAsync(getOrganisations, [])
  const list = (data ?? []).filter((o) => !filter || o.verification === filter)
  const camps = useAsync(() => getCampaigns(), [])

  return (
    <div className="mx-auto max-w-7xl px-4 pt-12 sm:px-6">
      <header className="max-w-3xl">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-thread-text">Organisations</p>
        <h1 className="mt-3 font-display text-4xl leading-tight font-medium tracking-tight sm:text-5xl">The people doing the work</h1>
        <p className="mt-4 text-lg text-ink-2">
          Every organisation applies and is checked by Amanat’s verifiers before it can create a campaign. Verification is a human review of
          registration documents, not something the blockchain proves.
        </p>
      </header>

      <section aria-labelledby="network-h" className="mt-10 rounded-lg border border-line bg-paper-raised p-4 sm:p-6">
        <div className="mb-2 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="network-h" className="font-display text-2xl text-ink">The network</h2>
            <p className="text-sm text-ink-2">Hover or focus an organisation to see its campaigns and the destinations they pay. Select any node to open it.</p>
          </div>
        </div>
        {loading || camps.loading ? <LoadingState rows={3} /> : data && camps.data ? <OrgNetwork orgs={data} campaigns={camps.data} /> : null}
        <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 border-t border-line pt-3 text-xs text-ink-2" aria-label="Network legend">
          <li className="inline-flex items-center gap-1.5"><span className="size-3 rounded-full border-[3px] border-amanat" /> Organisation (dashed: verification pending)</li>
          <li className="inline-flex items-center gap-1.5"><span className="size-3 rounded-full bg-[var(--viz-flood)]" /> Campaign (size = raised, hollow = completed)</li>
          <li className="inline-flex items-center gap-1.5"><span className="size-3 rounded-sm border-2 border-thread" /> Destination</li>
          <li className="inline-flex items-center gap-1.5"><span className="h-[3px] w-5 bg-thread" /> Paid</li>
          <li className="inline-flex items-center gap-1.5"><span className="w-5 border-t-2 border-dashed border-line-strong" /> Planned, not paid</li>
        </ul>
      </section>

      <div role="group" aria-label="Filter by verification" className="mt-10 flex flex-wrap gap-2 border-y border-line py-5">
        {FILTERS.map(([v, l]) => (
          <button
            key={l}
            type="button"
            aria-pressed={filter === v}
            onClick={() => setFilter(v)}
            className={`rounded-full border px-3.5 py-1.5 text-sm font-medium ${filter === v ? 'border-ink bg-ink text-paper' : 'border-line-strong bg-paper-raised text-ink-2 hover:text-ink'}`}
          >
            {l}
          </button>
        ))}
      </div>

      <div className="mt-8">
        {loading ? (
          <LoadingState rows={4} label="Loading organisations" />
        ) : error ? (
          <ErrorState onRetry={retry}>Organisations could not be loaded.</ErrorState>
        ) : list.length === 0 ? (
          <EmptyState title="No organisations match">Try another filter.</EmptyState>
        ) : (
          <ul className="grid gap-5 md:grid-cols-2">
            {list.map((o) => (
              <li key={o.id}>
                <Link to={`/organisations/${o.id}`} className="group flex h-full flex-col gap-4 rounded-lg border border-line bg-paper-raised p-6 hover:border-line-strong hover:shadow-2">
                  <div className="flex items-start justify-between gap-4">
                    <h2 className="font-display text-2xl leading-snug text-ink group-hover:underline">{o.name}</h2>
                    {o.verification === 'org_verified' && <BadgeCheck className="mt-1 size-6 shrink-0 text-amanat" aria-label="Verified" />}
                  </div>
                  <p className="inline-flex items-center gap-1.5 text-sm text-ink-3"><MapPin className="size-4" aria-hidden="true" />{o.city}, {o.province}</p>
                  <p className="text-sm text-ink-2">{o.about}</p>
                  <div className="mt-auto flex flex-wrap items-center gap-2 pt-2">
                    <StatusBadge status={o.verification} size="sm" />
                    {o.domains.map((d) => {
                      const D = DOMAINS[d]
                      return <span key={d} className="inline-flex items-center gap-1 rounded-full border border-line px-2 py-0.5 text-xs text-ink-2"><D.Icon className="size-3.5" aria-hidden="true" />{D.short}</span>
                    })}
                    <span className="ml-auto text-sm text-ink-3">{o.campaignCount} campaign{o.campaignCount === 1 ? '' : 's'}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
