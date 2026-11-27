import { lazy, Suspense, useCallback, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { useReducedMotion } from 'motion/react'
import { MapPin, Building, ShieldAlert } from 'lucide-react'
import useAsync from '../../lib/useAsync.js'
import { getCampaigns, getOrganisations } from '../../services/index.js'
import { DOMAIN_LIST, DOMAINS } from '../../data/domains.js'
import { formatAvax } from '../../lib/format.js'
import StatusBadge from '../../components/ui/StatusBadge.jsx'
import { SampleTag } from '../../components/ui/Sample.jsx'
import { LoadingState, ErrorState, EmptyState } from '../../components/ui/States.jsx'

const ImpactMap = lazy(() => import('../../components/map/ImpactMap.jsx'))

function Toggle({ on, onChange, children }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-line-strong bg-paper-raised px-3 py-1.5 text-sm text-ink-2 has-[:checked]:border-ink has-[:checked]:text-ink">
      <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} className="size-4 accent-[var(--amanat)]" />
      {children}
    </label>
  )
}

export default function MapPage() {
  const navigate = useNavigate()
  const reduce = useReducedMotion()
  const camps = useAsync(() => getCampaigns(), [])
  const orgs = useAsync(getOrganisations, [])
  const [show, setShow] = useState({ active: true, completed: true, orgs: true })
  const [domain, setDomain] = useState('')
  const [focus, setFocus] = useState(null)
  const onNavigate = useCallback((href) => navigate(href), [navigate])

  const points = useMemo(() => {
    if (!camps.data || !orgs.data) return []
    const cp = camps.data
      .filter((c) => (c.status === 'completed' ? show.completed : show.active) && (!domain || c.domain === domain))
      .map((c) => ({
        id: c.id, kind: 'campaign', lng: c.place.lng, lat: c.place.lat, title: c.title, domain: c.domain,
        subtitle: `${c.place.district}, ${c.place.province} · ${c.org.name}`, completed: c.status === 'completed', amount: c.money.raised, href: `/campaigns/${c.id}`,
        audit: c.audit?.status,
      }))
    const op = show.orgs
      ? orgs.data.filter((o) => !domain || o.domains.includes(domain)).map((o) => ({
        id: o.id, kind: 'organisation', lng: o.lng, lat: o.lat, title: o.name, subtitle: `${o.city}, ${o.province}`, href: `/organisations/${o.id}`, verification: o.verification,
      }))
      : []
    return [...cp, ...op]
  }, [camps.data, orgs.data, show, domain])

  const loading = camps.loading || orgs.loading
  const error = camps.error || orgs.error

  return (
    <div className="mx-auto max-w-7xl px-4 pt-12 sm:px-6">
      <header className="max-w-3xl">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-thread-text">Impact map</p>
        <h1 className="mt-3 font-display text-4xl leading-tight font-medium tracking-tight sm:text-5xl">Where help is going</h1>
        <p className="mt-4 text-lg text-ink-2">Campaigns by district and organisations by the city they work from, across Pakistan.</p>
      </header>

      <div className="mt-8 flex flex-col gap-3 border-y border-line py-4">
        <div role="group" aria-label="Show on map" className="flex flex-wrap gap-2">
          <Toggle on={show.active} onChange={(v) => setShow({ ...show, active: v })}>Active campaigns</Toggle>
          <Toggle on={show.completed} onChange={(v) => setShow({ ...show, completed: v })}>Completed campaigns</Toggle>
          <Toggle on={show.orgs} onChange={(v) => setShow({ ...show, orgs: v })}>Organisations</Toggle>
          <span className="ml-auto self-center"><SampleTag label="Sample locations" /></span>
        </div>
        <div role="group" aria-label="Filter by cause" className="flex flex-wrap gap-2">
          {[{ id: '', short: 'All causes' }, ...DOMAIN_LIST.filter((d) => !d.comingSoon)].map((d) => (
            <button key={d.id} type="button" aria-pressed={domain === d.id} onClick={() => setDomain(d.id)}
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm ${domain === d.id ? 'border-ink bg-ink text-paper' : 'border-line-strong text-ink-2 hover:text-ink'}`}>
              {d.id && <span className="size-2.5 rounded-full" style={{ background: `var(--viz-${d.id})` }} aria-hidden="true" />}
              {d.short}
            </button>
          ))}
        </div>
      </div>

      {loading ? <div className="mt-8"><LoadingState rows={5} /></div> : error ? <div className="mt-8"><ErrorState onRetry={() => { camps.retry(); orgs.retry() }}>Locations could not be loaded.</ErrorState></div> : (
        <div className="mt-6 grid gap-6 lg:h-[38rem] lg:grid-cols-[22rem_1fr]">
          <div className="order-2 flex min-h-0 flex-col lg:order-1">
            <p aria-live="polite" className="mb-2 text-sm text-ink-3">{points.length} location{points.length === 1 ? '' : 's'}</p>
            {points.length === 0 ? <EmptyState title="Nothing to show">Turn on a layer or choose another cause.</EmptyState> : (
              <ul className="flex min-h-0 flex-col divide-y divide-line overflow-y-auto rounded-lg border border-line bg-paper-raised">
                {points.map((p) => (
                  <li key={p.kind + p.id}>
                    <button type="button" onClick={() => setFocus({ ...p })} className="flex w-full items-start gap-3 p-4 text-left hover:bg-paper-sunken focus-visible:bg-paper-sunken">
                      {p.kind === 'campaign' ? (
                        <span className="mt-1 size-3.5 shrink-0 rounded-full" style={p.completed ? { border: `3px solid var(--viz-${p.domain})` } : { background: `var(--viz-${p.domain})` }} aria-hidden="true" />
                      ) : (
                        <Building className="mt-0.5 size-4 shrink-0 text-amanat" aria-hidden="true" />
                      )}
                      <span className="flex min-w-0 flex-col gap-1">
                        <span className="font-medium text-ink">{p.title}</span>
                        <span className="inline-flex items-center gap-1 text-xs text-ink-3"><MapPin className="size-3" aria-hidden="true" />{p.subtitle}</span>
                        <span className="flex flex-wrap items-center gap-2">
                          {p.kind === 'campaign' && <span className="text-xs text-ink-2">{DOMAINS[p.domain].short} · {formatAvax(p.amount)} raised</span>}
                          {p.completed && <StatusBadge status="campaign_completed" size="sm" />}
                          {p.verification && <StatusBadge status={p.verification} size="sm" />}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="order-1 h-[26rem] lg:order-2 lg:h-auto">
            <Suspense fallback={<div className="h-full animate-pulse rounded-lg bg-paper-sunken" />}>
              <ImpactMap points={points} focus={focus} onNavigate={onNavigate} reduceMotion={reduce} />
            </Suspense>
          </div>
        </div>
      )}

      <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <ul className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-ink-2" aria-label="Map legend">
          <li className="inline-flex items-center gap-1.5"><span className="size-3 rounded-full bg-[var(--viz-flood)]" /> Active campaign (colour = cause)</li>
          <li className="inline-flex items-center gap-1.5"><span className="size-3 rounded-full border-[3px] border-[var(--viz-flood)]" /> Completed campaign</li>
          <li className="inline-flex items-center gap-1.5"><span className="size-3 rounded-full border-[3px] border-amanat bg-paper-raised" /> Organisation</li>
          <li className="inline-flex items-center gap-1.5"><span className="size-3 rounded-full bg-thread" /> Several nearby (click to zoom)</li>
        </ul>
        <p className="flex max-w-md gap-2 text-xs text-ink-3">
          <ShieldAlert className="size-4 shrink-0" aria-hidden="true" />
          Campaigns are placed at district level and organisations at their city. Families’ homes and individual locations are never shown.
        </p>
      </div>
    </div>
  )
}
