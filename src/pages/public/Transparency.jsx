import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ArrowRight, X } from 'lucide-react'
import useAsync from '../../lib/useAsync.js'
import { getFlow } from '../../services/ledger.js'
import { DOMAIN_LIST, DOMAINS } from '../../data/domains.js'
import { formatAvax } from '../../lib/format.js'
import FlowSankey from '../../components/chain/FlowSankey.jsx'
import WeeklyChart from '../../components/chain/WeeklyChart.jsx'
import CauseShare from '../../components/chain/CauseShare.jsx'
import StatusBadge from '../../components/ui/StatusBadge.jsx'
import Button from '../../components/ui/Button.jsx'
import { SampleTag } from '../../components/ui/Sample.jsx'
import { LoadingState, ErrorState } from '../../components/ui/States.jsx'

function Section({ kicker, title, children, intro }) {
  return (
    <section className="mt-16">
      <p className="font-mono text-xs uppercase tracking-[0.18em] text-thread-text">{kicker}</p>
      <h2 className="mt-2 font-display text-3xl leading-tight font-medium tracking-tight text-ink">{title}</h2>
      {intro && <p className="mt-3 max-w-3xl text-ink-2">{intro}</p>}
      <div className="mt-6">{children}</div>
    </section>
  )
}

function Selected({ c, onClose }) {
  const proofs = c.milestones.filter((m) => m.proof).length
  return (
    <div className="flex flex-col gap-4 rounded-lg border border-line bg-paper-raised p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs text-ink-3"><span className="size-2.5 rounded-sm" style={{ background: `var(--viz-${c.domain})` }} />{DOMAINS[c.domain].short}</span>
          <h3 className="mt-1 font-display text-xl text-ink">{c.title}</h3>
        </div>
        <button type="button" onClick={onClose} aria-label="Clear selection" className="rounded p-1 text-ink-3 hover:text-ink"><X className="size-4" /></button>
      </div>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div><dt className="text-ink-3">Raised</dt><dd className="font-medium text-ink tabular-nums">{formatAvax(c.money.raised)}</dd></div>
        <div><dt className="text-ink-3">Released</dt><dd className="font-medium text-ink tabular-nums">{formatAvax(c.money.released)}</dd></div>
        <div><dt className="text-ink-3">Locked</dt><dd className="font-medium text-ink tabular-nums">{formatAvax(c.money.locked)}</dd></div>
        <div><dt className="text-ink-3">Evidence</dt><dd className="font-medium text-ink">{proofs} of {c.milestones.length} milestones</dd></div>
      </dl>
      <Link to={`/campaigns/${c.id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-amanat">Open campaign <ArrowRight className="size-4" aria-hidden="true" /></Link>
    </div>
  )
}

export default function Transparency() {
  const [params, setParams] = useSearchParams()
  const domain = params.get('domain') || ''
  const [selected, setSelected] = useState(null)
  const { data, loading, error, retry } = useAsync(() => getFlow({ domain }), [domain])

  const sel = data?.campaigns.find((c) => c.id === selected)
  const sum = (k) => (data?.campaigns ?? []).reduce((a, c) => a + c.money[k], 0)

  return (
    <div className="mx-auto max-w-7xl px-4 pt-12 sm:px-6">
      <header className="max-w-3xl">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-thread-text">Transparency in Motion</p>
        <h1 className="mt-3 font-display text-4xl leading-tight font-medium tracking-tight sm:text-5xl">Watch the money move</h1>
        <p className="mt-4 text-lg text-ink-2">
          Every donated rupee, from the moment it enters the smart contract to the shop, hospital or school it pays, or the contract where it still
          waits. Built from the same ledger anyone can search.
        </p>
      </header>

      <div role="group" aria-label="Filter by cause" className="mt-8 flex flex-wrap gap-2 border-y border-line py-4">
        {[{ id: '', short: 'All causes' }, ...DOMAIN_LIST.filter((d) => !d.comingSoon)].map((d) => (
          <button key={d.id} type="button" aria-pressed={domain === d.id}
            onClick={() => { setSelected(null); setParams(d.id ? { domain: d.id } : {}, { replace: true }) }}
            className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-medium ${domain === d.id ? 'border-ink bg-ink text-paper' : 'border-line-strong bg-paper-raised text-ink-2 hover:text-ink'}`}>
            {d.id && <span className="size-2.5 rounded-sm" style={{ background: `var(--viz-${d.id})` }} aria-hidden="true" />}
            {d.short}
          </button>
        ))}
        <span className="ml-auto self-center"><SampleTag label="Simulated data" /></span>
      </div>

      {loading ? <div className="mt-10"><LoadingState rows={5} /></div> : error ? <div className="mt-10"><ErrorState onRetry={retry}>The flow could not be loaded.</ErrorState></div> : (
        <>
          <Section kicker="Where the money is now" title="From donors to destinations"
            intro="Thread particles show money moving. Select a campaign to follow its path. There is no “spent” column: a payment to a shop shows who was paid, not what happened next. That needs evidence and an audit.">
            <div className="grid gap-6 xl:grid-cols-[1fr_18rem]">
              <div className="min-w-0 rounded-lg border border-line bg-paper-raised p-4">
                <FlowSankey campaigns={data.campaigns} selected={selected} onSelect={setSelected} />
                <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 border-t border-line pt-3 text-xs text-ink-2">
                  <li className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-thread" /> Money moving</li>
                  <li className="inline-flex items-center gap-1.5"><span className="h-2.5 w-4 rounded-sm bg-seal opacity-40" /> Held by the contract</li>
                  <li className="inline-flex items-center gap-1.5"><span className="h-2.5 w-4 rounded-sm bg-thread" /> Destination paid</li>
                  <li className="text-ink-3">Band width = amount in AVAX</li>
                </ul>
              </div>
              <div className="flex min-w-0 flex-col gap-4">
                {sel ? <Selected c={sel} onClose={() => setSelected(null)} /> : (
                  <div className="rounded-lg border border-dashed border-line-strong p-5 text-sm text-ink-2">Select a campaign in the diagram to follow its money.</div>
                )}
                <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-lg border border-line bg-line text-sm xl:grid-cols-1">
                  {[['Raised', sum('raised')], ['Released', sum('released')], ['Still locked', sum('locked')]].map(([k, v]) => (
                    <div key={k} className="bg-paper-raised p-4"><dt className="text-xs uppercase tracking-wider text-ink-3">{k}</dt><dd className="font-display text-xl text-ink tabular-nums">{formatAvax(v, 1)}</dd></div>
                  ))}
                </dl>
              </div>
            </div>
            <details className="mt-4 rounded-lg border border-line bg-paper-raised">
              <summary className="cursor-pointer px-5 py-3 text-sm font-semibold text-ink">View the flow as a table</summary>
              <div className="overflow-x-auto border-t border-line">
                <table className="w-full min-w-[36rem] text-sm">
                  <thead className="bg-paper-sunken text-left text-xs uppercase tracking-wider text-ink-3">
                    <tr><th className="px-4 py-2 font-medium">Campaign</th><th className="px-4 py-2 text-right font-medium">Raised</th><th className="px-4 py-2 font-medium">Paid to</th><th className="px-4 py-2 text-right font-medium">Still locked</th></tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {data.campaigns.map((c) => (
                      <tr key={c.id}>
                        <td className="px-4 py-2.5 text-ink">{c.title}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{formatAvax(c.money.raised)}</td>
                        <td className="px-4 py-2.5 text-ink-2">{c.milestones.filter((m) => m.state === 'released').map((m) => `${m.destination.name} (${formatAvax(m.amount)})`).join(', ') || '—'}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{formatAvax(c.money.locked)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </Section>

          <Section kicker="Kept apart" title="Seven stages, never mixed up"
            intro="Each column is a different kind of fact. Money columns come from the contract; evidence and audit columns come from people.">
            <div className="overflow-x-auto rounded-lg border border-line">
              <table className="w-full min-w-[64rem] text-sm">
                <caption className="sr-only">Stage-by-stage breakdown per campaign</caption>
                <thead className="bg-paper-sunken text-left text-xs uppercase tracking-wider text-ink-3">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 font-medium">Campaign</th>
                    <th scope="col" className="px-4 py-2.5 text-right font-medium">Received</th>
                    <th scope="col" className="px-4 py-2.5 text-right font-medium">Allocated</th>
                    <th scope="col" className="px-4 py-2.5 text-right font-medium">Released</th>
                    <th scope="col" className="px-4 py-2.5 font-medium">Spent</th>
                    <th scope="col" className="px-4 py-2.5 font-medium">Evidence submitted</th>
                    <th scope="col" className="px-4 py-2.5 font-medium">Evidence reviewed</th>
                    <th scope="col" className="px-4 py-2.5 font-medium">Audit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line bg-paper-raised">
                  {data.campaigns.map((c) => {
                    const proofs = c.milestones.filter((m) => m.proof).length
                    const reviewed = c.audit?.status === 'audit_passed' ? proofs : 0
                    return (
                      <tr key={c.id} className="align-top">
                        <td className="px-4 py-3"><Link to={`/campaigns/${c.id}`} className="font-medium text-ink hover:underline">{c.title}</Link></td>
                        <td className="px-4 py-3 text-right tabular-nums">{formatAvax(c.money.raised)}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{formatAvax(c.goal)}<span className="block text-xs text-ink-3">planned</span></td>
                        <td className="px-4 py-3 text-right tabular-nums">{formatAvax(c.money.released)}</td>
                        <td className="px-4 py-3 text-ink-3">Not recorded on chain</td>
                        <td className="px-4 py-3 text-ink-2">{proofs} of {c.milestones.length}</td>
                        <td className="px-4 py-3 text-ink-2">{reviewed} of {proofs}</td>
                        <td className="px-4 py-3">{c.audit ? <StatusBadge status={c.audit.status} size="sm" /> : <span className="text-ink-3">After completion</span>}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-sm text-ink-3">
              “Allocated” is the plan fixed when the campaign was created. “Spent” isn’t something the blockchain can see: once a shop is paid, only
              evidence and audits can say how the money was used.
            </p>
          </Section>

          <Section kicker="Over time" title="Money in, money out, week by week">
            <div className="rounded-lg border border-line bg-paper-raised p-5"><WeeklyChart series={data.series} /></div>
            <details className="mt-4 rounded-lg border border-line bg-paper-raised">
              <summary className="cursor-pointer px-5 py-3 text-sm font-semibold text-ink">View as a table</summary>
              <div className="max-h-80 overflow-auto border-t border-line">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-paper-sunken text-left text-xs uppercase tracking-wider text-ink-3">
                    <tr><th className="px-4 py-2 font-medium">Week of</th><th className="px-4 py-2 text-right font-medium">Gifts</th><th className="px-4 py-2 text-right font-medium">Donated</th><th className="px-4 py-2 text-right font-medium">Released</th></tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {data.series.map((s) => (
                      <tr key={s.week}><td className="px-4 py-2 tabular-nums">{s.week}</td><td className="px-4 py-2 text-right tabular-nums">{s.donations}</td><td className="px-4 py-2 text-right tabular-nums">{formatAvax(s.donated)}</td><td className="px-4 py-2 text-right tabular-nums">{formatAvax(s.released)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </Section>

          {!domain && (
            <Section kicker="By cause" title="Where giving goes">
              <div className="rounded-lg border border-line bg-paper-raised p-5"><CauseShare campaigns={data.campaigns} /></div>
            </Section>
          )}

          <section className="mt-16 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[
              ['/track', 'Track a donation', 'Paste a transaction hash and follow one gift.'],
              ['/ledger', 'Search the ledger', 'Every contract transaction, newest first.'],
              ['/map', 'Impact map', 'Where campaigns and organisations are, by district.'],
              ['/library', 'Reports and audits', 'Evidence, financial records and audit reports.'],
              ['/how-it-works', 'How it works', 'What each stage proves, and what it doesn’t.'],
            ].map(([to, h, b]) => (
              <Link key={to} to={to} className="group flex flex-col gap-2 rounded-lg border border-line bg-paper-raised p-5 hover:border-line-strong hover:shadow-1">
                <span className="inline-flex items-center gap-1 font-semibold text-ink">{h} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" /></span>
                <span className="text-sm text-ink-2">{b}</span>
              </Link>
            ))}
          </section>
          <div className="mt-6"><Button as={Link} to="/campaigns" variant="quiet" className="-ml-5">Give to a campaign <ArrowRight className="size-4" aria-hidden="true" /></Button></div>
        </>
      )}
    </div>
  )
}
