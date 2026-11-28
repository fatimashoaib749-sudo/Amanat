import { lazy, Suspense, useCallback, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useReducedMotion } from 'motion/react'
import BackLink from '../../components/ui/BackLink.jsx'
import useAsync from '../../lib/useAsync.js'
import { getCampaigns, getOrganisations } from '../../services/index.js'
import { DOMAIN_LIST, DOMAINS } from '../../data/domains.js'
import { useCurrency } from '../../currency/currency.jsx'
import { SampleTag } from '../../components/ui/Sample.jsx'
import StatusBadge from '../../components/ui/StatusBadge.jsx'
import { LoadingState, ErrorState, EmptyState } from '../../components/ui/States.jsx'

const ImpactMap = lazy(() => import('../../components/map/ImpactMap.jsx'))
const isDemo = import.meta.env.VITE_DATA_SOURCE === 'demo'

const count = (n, singular) => `${n} ${singular}${n === 1 ? '' : 's'}`
const textOf = (...values) => values.map((v) => (v == null ? '' : String(v).trim())).find(Boolean) || ''

function Toggle({ on, onChange, children }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-line-strong bg-paper-raised px-3 py-1.5 text-sm text-ink-2 has-[:checked]:border-ink has-[:checked]:text-ink">
      <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} className="size-4 accent-[var(--amanat)]" />
      {children}
    </label>
  )
}

function markerStyle(p) {
  if (p.kind === 'organisation') return { background: 'var(--paper-raised)', border: '2px solid var(--amanat)' }
  const color = p.domain ? `var(--viz-${p.domain})` : 'var(--thread)'
  return p.completed
    ? { background: 'var(--paper-raised)', border: `2px solid ${color}` }
    : { background: color, border: '2px solid var(--paper-raised)', boxShadow: '0 0 0 1px var(--line-strong)' }
}

function LocationCard({ point, onFocus }) {
  const { formatMoney } = useCurrency()
  const content = (
    <>
      <span className="flex items-start gap-2.5">
        <span aria-hidden="true" className="mt-1.5 size-3 shrink-0 rounded-full" style={markerStyle(point)} />
        <span className="font-medium text-ink">{point.title}</span>
      </span>
      <span className="pl-5.5 text-xs text-ink-3">{point.subtitle || 'Region not provided'}</span>
      <span className="mt-auto flex flex-wrap items-center gap-2 pl-5.5 text-xs text-ink-2">
        {point.kind === 'campaign' && <>{DOMAINS[point.domain]?.short ?? 'Cause'} · {formatMoney(point.amount ?? 0)} raised</>}
        {point.completed && <StatusBadge status="campaign_completed" size="sm" />}
        {point.verification && <StatusBadge status={point.verification} size="sm" />}
      </span>
    </>
  )
  const className = 'flex h-full w-full flex-col gap-2 rounded-lg border border-line bg-paper-raised p-4 text-left hover:border-line-strong hover:shadow-1'
  return onFocus
    ? <button type="button" onClick={() => onFocus(point)} className={className}>{content}</button>
    : <Link to={point.href} className={className}>{content}</Link>
}

function MapPlaceholder({ demo }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-line-strong bg-paper-raised p-8 text-center">
      <h2 className="font-display text-2xl text-ink">Region-level coverage only</h2>
      <p className="max-w-md text-sm text-ink-2">
        {demo
          ? 'The demo backend provides province, district and city names, not coordinates. No points are plotted; use the region panel for coverage.'
          : 'These records do not include usable coordinates, so no points are plotted. Use the region panel for coverage.'}
      </p>
    </div>
  )
}

function CoveragePanel({ regions, level, onLevel }) {
  const max = Math.max(1, ...regions.map((r) => r.total))
  return (
    <section aria-labelledby="coverage-heading" className="flex min-h-0 flex-col rounded-lg border border-line bg-paper-raised">
      <div className="flex flex-col gap-3 border-b border-line px-4 py-3.5">
        <div>
          <h2 id="coverage-heading" className="font-display text-xl text-ink">Coverage by region</h2>
          <p className="text-xs text-ink-3">Matches the current filters</p>
        </div>
        <div role="group" aria-label="Group regions by" className="flex rounded-md border border-line p-0.5 text-xs">
          {[['province', 'Province'], ['district', 'District / city']].map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={level === value}
              onClick={() => onLevel(value)}
              className={`rounded px-2.5 py-1 font-medium ${level === value ? 'bg-ink text-paper' : 'text-ink-2 hover:text-ink'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {regions.length === 0 ? (
        <div className="p-4"><EmptyState title="No regions to show">Choose another cause or turn on a layer.</EmptyState></div>
      ) : (
        <>
          <ul className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto p-4 lg:max-h-[30rem]">
            {regions.map((r) => (
              <li key={r.key}>
                <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
                  <span className="truncate text-ink" title={r.key}>{r.key}</span>
                  <span className="shrink-0 tabular-nums text-ink-2">{r.total}</span>
                </div>
                <div
                  role="img"
                  aria-label={`${r.key}: ${count(r.campaigns, 'campaign')}, ${count(r.organisations, 'organisation')}`}
                  className="flex h-1.5 overflow-hidden rounded-full bg-paper-sunken"
                >
                  <span style={{ width: `${(r.campaigns / max) * 100}%`, background: 'var(--amanat)' }} />
                  <span style={{ width: `${(r.organisations / max) * 100}%`, background: 'var(--thread)' }} />
                </div>
                <p className="mt-1 text-xs text-ink-3">
                  {count(r.campaigns, 'campaign')} · {count(r.organisations, 'organisation')}
                </p>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-line px-4 py-2.5 text-xs text-ink-2">
            <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-amanat" aria-hidden="true" />Campaigns</span>
            <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-thread" aria-hidden="true" />Organisations</span>
          </div>
        </>
      )}
    </section>
  )
}

export default function MapPage() {
  const navigate = useNavigate()
  const reduce = useReducedMotion()
  const camps = useAsync(() => getCampaigns(), [])
  const orgs = useAsync(getOrganisations, [])
  const [show, setShow] = useState({ active: true, completed: true, orgs: true })
  const [domain, setDomain] = useState('')
  const [level, setLevel] = useState('province')
  const [focus, setFocus] = useState(null)
  const onNavigate = useCallback((href) => navigate(href), [navigate])

  const points = useMemo(() => {
    if (!camps.data || !orgs.data) return []
    const campaigns = camps.data
      .filter((c) => (c.status === 'completed' ? show.completed : show.active) && (!domain || c.domain === domain))
      .map((c) => {
        const place = c.place ?? {}
        const province = textOf(place.province, c.province)
        const district = textOf(place.district, c.district)
        return {
          id: c.id,
          kind: 'campaign',
          lng: place.lng ?? c.lng,
          lat: place.lat ?? c.lat,
          title: textOf(c.title) || 'Untitled campaign',
          domain: c.domain,
          subtitle: [district, province, textOf(c.org?.name)].filter(Boolean).join(' · '),
          province,
          district,
          completed: c.status === 'completed',
          amount: c.money?.raised ?? c.raised,
          href: `/campaigns/${c.id}`,
        }
      })
    const organisations = show.orgs
      ? orgs.data
        .filter((o) => !domain || (o.domains ?? []).includes(domain))
        .map((o) => ({
          id: o.id,
          kind: 'organisation',
          lng: o.lng,
          lat: o.lat,
          title: textOf(o.name) || 'Organisation',
          subtitle: [textOf(o.city), textOf(o.province)].filter(Boolean).join(', '),
          province: textOf(o.province),
          district: textOf(o.city),
          href: `/organisations/${o.id}`,
          verification: o.verification,
        }))
      : []
    return [...campaigns, ...organisations]
  }, [camps.data, orgs.data, show, domain])

  const mappable = useMemo(
    () => (isDemo ? [] : points.filter((p) => Number.isFinite(Number(p.lng)) && Number.isFinite(Number(p.lat)))),
    [points],
  )

  const regions = useMemo(() => {
    const groups = new Map()
    for (const p of points) {
      const province = p.province || ''
      const district = p.district || ''
      const key = level === 'province' ? province : (district && province ? `${district}, ${province}` : district || province)
      if (!key) continue
      const group = groups.get(key) ?? { key, campaigns: 0, organisations: 0, total: 0 }
      if (p.kind === 'campaign') group.campaigns += 1
      else group.organisations += 1
      group.total += 1
      groups.set(key, group)
    }
    return [...groups.values()].sort((a, b) => b.total - a.total || a.key.localeCompare(b.key))
  }, [points, level])

  const clearFilters = () => {
    setShow({ active: true, completed: true, orgs: true })
    setDomain('')
    setFocus(null)
  }

  const loading = camps.loading || orgs.loading
  const error = camps.error || orgs.error

  return (
    <div className="mx-auto max-w-7xl px-4 pt-12 sm:px-6">
      <BackLink to="/campaigns">All campaigns</BackLink>
      <header className="mt-6 max-w-3xl">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-thread-text">Impact map</p>
        <h1 className="mt-3 font-display text-4xl leading-tight font-medium tracking-tight sm:text-5xl">Where help is going</h1>
        <p className="mt-4 text-lg text-ink-2">Campaigns and organisations grouped by the region they work in.</p>
        <p className="mt-2 text-sm text-ink-3">
          District or city level only, never a beneficiary’s location.{' '}
          <Link to="/documentation#blockchain" className="font-medium text-amanat underline underline-offset-2">How blockchain is used</Link>
        </p>
      </header>

      <div className="mt-8 flex flex-col gap-4 border-y border-line py-4">
        <div role="group" aria-label="Show on map" className="flex flex-wrap items-center gap-2">
          <Toggle on={show.active} onChange={(v) => { setShow({ ...show, active: v }); setFocus(null) }}>Active campaigns</Toggle>
          <Toggle on={show.completed} onChange={(v) => { setShow({ ...show, completed: v }); setFocus(null) }}>Completed campaigns</Toggle>
          <Toggle on={show.orgs} onChange={(v) => { setShow({ ...show, orgs: v }); setFocus(null) }}>Organisations</Toggle>
          {!isDemo && mappable.length > 0 && <span className="ml-auto self-center"><SampleTag label="Sample locations" /></span>}
        </div>
        <div role="group" aria-label="Filter by cause" className="flex flex-wrap gap-2">
          {[{ id: '', short: 'All causes' }, ...DOMAIN_LIST.filter((d) => !d.comingSoon)].map((d) => (
            <button
              key={d.id}
              type="button"
              aria-pressed={domain === d.id}
              onClick={() => { setDomain(d.id); setFocus(null) }}
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm ${domain === d.id ? 'border-ink bg-ink text-paper' : 'border-line-strong text-ink-2 hover:text-ink'}`}
            >
              {d.id && <span className="size-2.5 rounded-full" style={{ background: `var(--viz-${d.id})` }} aria-hidden="true" />}
              {d.short}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="mt-8"><LoadingState rows={5} label="Loading impact map" /></div>
      ) : error ? (
        <div className="mt-8"><ErrorState onRetry={() => { camps.retry(); orgs.retry() }}>Locations could not be loaded.</ErrorState></div>
      ) : points.length === 0 ? (
        <div className="mt-8">
          <EmptyState title="Nothing to show" action={<button type="button" onClick={clearFilters} className="rounded-[var(--radius-seal)] border border-line-strong bg-paper-raised px-3 py-1.5 text-sm text-ink hover:border-ink">Clear filters</button>}>
            Turn on a layer or choose another cause.
          </EmptyState>
        </div>
      ) : (
        <>
          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="order-1 h-[26rem] min-w-0 lg:order-1 lg:h-[38rem]">
              {mappable.length > 0 ? (
                <Suspense fallback={<div className="h-full animate-pulse rounded-lg bg-paper-sunken" />}>
                  <ImpactMap points={mappable} focus={focus} onNavigate={onNavigate} reduceMotion={!!reduce} />
                </Suspense>
              ) : <MapPlaceholder demo={isDemo} />}
            </div>
            <div className="order-2 min-w-0 lg:order-2">
              <CoveragePanel regions={regions} level={level} onLevel={setLevel} />
            </div>
          </div>

          <section aria-labelledby="locations-heading" className="mt-8">
            <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-line pb-3">
              <h2 id="locations-heading" className="font-display text-2xl text-ink">Locations</h2>
              <p aria-live="polite" className="text-sm text-ink-3">{count(points.length, 'location')}</p>
            </div>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {points.map((p) => (
                <li key={`${p.kind}:${p.id}`}>
                  <LocationCard point={p} onFocus={mappable.length > 0 ? setFocus : null} />
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  )
}
