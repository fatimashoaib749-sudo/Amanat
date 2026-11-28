import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ArrowRight, X } from 'lucide-react'
import useAsync from '../../lib/useAsync.js'
import { getFlow } from '../../services/ledger.js'
import { DOMAIN_LIST, DOMAINS } from '../../data/domains.js'
import { useCurrency } from '../../currency/currency.jsx'
import FlowSankey from '../../components/chain/FlowSankey.jsx'
import WeeklyChart from '../../components/chain/WeeklyChart.jsx'
import CauseShare from '../../components/chain/CauseShare.jsx'
import { LoadingState, ErrorState } from '../../components/ui/States.jsx'

const LINK = 'font-medium text-amanat underline underline-offset-2'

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
  const { formatMoney } = useCurrency()
  const proofs = (c.milestones ?? []).filter((m) => m.proof).length
  return (
    <div className="flex flex-col gap-4 rounded-lg border border-line bg-paper-raised p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs text-ink-3"><span className="size-2.5 rounded-sm" style={{ background: `var(--viz-${c.domain})` }} />{DOMAINS[c.domain]?.short ?? c.domain}</span>
          <h3 className="mt-1 font-display text-xl text-ink">{c.title}</h3>
        </div>
        <button type="button" onClick={onClose} aria-label="Clear selection" className="rounded p-1 text-ink-3 hover:text-ink"><X className="size-4" /></button>
      </div>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div><dt className="text-ink-3">Raised</dt><dd className="font-medium text-ink tabular-nums">{formatMoney(c.money?.raised)}</dd></div>
        <div><dt className="text-ink-3">Released</dt><dd className="font-medium text-ink tabular-nums">{formatMoney(c.money?.released)}</dd></div>
        <div><dt className="text-ink-3">Locked</dt><dd className="font-medium text-ink tabular-nums">{formatMoney(c.money?.locked)}</dd></div>
        <div><dt className="text-ink-3">Evidence</dt><dd className="font-medium text-ink">{proofs} of {(c.milestones ?? []).length} milestones</dd></div>
      </dl>
      <Link to={`/campaigns/${c.id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-amanat">Open campaign <ArrowRight className="size-4" aria-hidden="true" /></Link>
    </div>
  )
}

export default function Transparency() {
  const { display, formatMoney } = useCurrency()
  const [params, setParams] = useSearchParams()
  const domain = params.get('domain') || ''
  const [selected, setSelected] = useState(null)
  const { data, loading, error, retry } = useAsync(() => getFlow({ domain }), [domain])

  const sel = data?.campaigns?.find((c) => c.id === selected)
  const sum = (k) => (data?.campaigns ?? []).reduce((a, c) => a + (c.money?.[k] ?? 0), 0)

  return (
    <div className="mx-auto max-w-7xl px-4 pt-12 sm:px-6">
      <header className="max-w-3xl">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-thread-text">Transparency</p>
        <h1 className="mt-3 font-display text-4xl leading-tight font-medium tracking-tight sm:text-5xl">Watch the money move</h1>
        <p className="mt-4 text-lg text-ink-2">Follow donations from the contract to the destinations they pay.</p>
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
      </div>

      {loading ? <div className="mt-10"><LoadingState rows={5} /></div> : error ? <div className="mt-10"><ErrorState onRetry={retry}>The flow could not be loaded.</ErrorState></div> : (
        <>
          <Section kicker="Where the money is now" title="From donors to destinations"
            intro={
              <>
                Select a campaign to follow its path. A payment shows who was paid, not what happened next.{' '}
                <Link to="/documentation#blockchain" className={LINK}>What the contract records prove</Link>
              </>
            }>
            <div className="grid gap-6 xl:grid-cols-[1fr_18rem]">
              <div className="min-w-0 rounded-lg border border-line bg-paper-raised p-4">
                <FlowSankey campaigns={data?.campaigns ?? []} selected={selected} onSelect={setSelected} />
                <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 border-t border-line pt-3 text-xs text-ink-2">
                  <li className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-thread" /> Money moving</li>
                  <li className="inline-flex items-center gap-1.5"><span className="h-2.5 w-4 rounded-sm bg-seal opacity-40" /> Held by the contract</li>
                  <li className="inline-flex items-center gap-1.5"><span className="h-2.5 w-4 rounded-sm bg-thread" /> Destination paid</li>
                  <li className="text-ink-3">Band width = amount in {display === 'pkr' ? 'PKR' : 'AVAX'}</li>
                </ul>
              </div>
              <div className="flex min-w-0 flex-col gap-4">
                {sel ? <Selected c={sel} onClose={() => setSelected(null)} /> : (
                  <div className="rounded-lg border border-dashed border-line-strong p-5 text-sm text-ink-2">Select a campaign in the diagram to follow its money.</div>
                )}
                <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-lg border border-line bg-line text-sm xl:grid-cols-1">
                  {[['Raised', sum('raised')], ['Released', sum('released')], ['Still locked', sum('locked')]].map(([k, v]) => (
                    <div key={k} className="bg-paper-raised p-4"><dt className="text-xs uppercase tracking-wider text-ink-3">{k}</dt><dd className="font-display text-xl text-ink tabular-nums">{formatMoney(v, 1)}</dd></div>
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
                    {(data?.campaigns ?? []).map((c) => (
                      <tr key={c.id}>
                        <td className="px-4 py-2.5 text-ink">{c.title}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{formatMoney(c.money?.raised)}</td>
                        <td className="px-4 py-2.5 text-ink-2">{(c.milestones ?? []).filter((m) => m.state === 'released').map((m) => `${m.destination?.name} (${formatMoney(m.amount)})`).join(', ') || '—'}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{formatMoney(c.money?.locked)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </Section>

          <Section kicker="Campaign records" title="Totals by campaign" intro="Contract figures for each campaign.">
            <div className="overflow-x-auto rounded-lg border border-line">
              <table className="w-full min-w-[48rem] text-sm">
                <caption className="sr-only">Campaign totals from contract records</caption>
                <thead className="bg-paper-sunken text-left text-xs uppercase tracking-wider text-ink-3">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 font-medium">Campaign</th>
                    <th scope="col" className="px-4 py-2.5 text-right font-medium">Received</th>
                    <th scope="col" className="px-4 py-2.5 text-right font-medium">Goal</th>
                    <th scope="col" className="px-4 py-2.5 text-right font-medium">Released</th>
                    <th scope="col" className="px-4 py-2.5 text-right font-medium">Locked</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line bg-paper-raised">
                  {(data?.campaigns ?? []).map((c) => (
                    <tr key={c.id} className="align-top">
                      <td className="px-4 py-3"><Link to={`/campaigns/${c.id}`} className="font-medium text-ink hover:underline">{c.title}</Link></td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatMoney(c.money?.raised)}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatMoney(c.goal)}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatMoney(c.money?.released)}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatMoney(c.money?.locked)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-sm text-ink-3">Goal is the campaign target, not an amount paid.</p>
          </Section>

          <Section kicker="Over time" title="Money in, money out, week by week">
            <div className="rounded-lg border border-line bg-paper-raised p-5"><WeeklyChart series={data?.series ?? []} /></div>
            <details className="mt-4 rounded-lg border border-line bg-paper-raised">
              <summary className="cursor-pointer px-5 py-3 text-sm font-semibold text-ink">View as a table</summary>
              <div className="max-h-80 overflow-auto border-t border-line">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-paper-sunken text-left text-xs uppercase tracking-wider text-ink-3">
                    <tr><th className="px-4 py-2 font-medium">Week of</th><th className="px-4 py-2 text-right font-medium">Gifts</th><th className="px-4 py-2 text-right font-medium">Donated</th><th className="px-4 py-2 text-right font-medium">Released</th></tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {(data?.series ?? []).map((s) => (
                      <tr key={s.week}><td className="px-4 py-2 tabular-nums">{s.week}</td><td className="px-4 py-2 text-right tabular-nums">{s.donations}</td><td className="px-4 py-2 text-right tabular-nums">{formatMoney(s.donated)}</td><td className="px-4 py-2 text-right tabular-nums">{formatMoney(s.released)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </Section>

          {!domain && (
            <Section kicker="By cause" title="Where giving goes">
              <div className="rounded-lg border border-line bg-paper-raised p-5"><CauseShare campaigns={data?.campaigns ?? []} /></div>
            </Section>
          )}
        </>
      )}
    </div>
  )
}
