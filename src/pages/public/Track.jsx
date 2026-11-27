import { Link, useSearchParams } from 'react-router'
import { Search } from 'lucide-react'
import useAsync from '../../lib/useAsync.js'
import { trackDonation, trackerExamples } from '../../services/ledger.js'
import { formatAvax, shortHash } from '../../lib/format.js'
import JourneyTimeline from '../../components/ui/JourneyTimeline.jsx'
import Button from '../../components/ui/Button.jsx'
import { LoadingState, EmptyState } from '../../components/ui/States.jsx'
import { SampleTag } from '../../components/ui/Sample.jsx'

/** Five plain stages; how far this donation's campaign has got. */
function StageStrip({ d }) {
  const ms = d.campaign.milestones
  const stages = [
    ['Given', true],
    ['Locked in contract', true],
    ['Released (some)', ms.some((m) => m.state === 'released')],
    ['Delivery confirmed', ms.some((m) => m.state === 'redeemed')],
    ['Audited', d.campaign.audit?.status === 'audit_passed'],
  ]
  return (
    <ol className="grid grid-cols-5 gap-1" aria-label="Stages reached">
      {stages.map(([label, on]) => (
        <li key={label} className="flex flex-col gap-2">
          <span className={`h-1.5 rounded-full ${on ? 'bg-thread' : 'bg-paper-sunken'}`} aria-hidden="true" />
          <span className={`text-[0.6875rem] leading-tight sm:text-xs ${on ? 'font-semibold text-ink' : 'text-ink-3'}`}>
            {label}<span className="sr-only">{on ? ': reached' : ': not yet'}</span>
          </span>
        </li>
      ))}
    </ol>
  )
}

function Result({ q }) {
  const { data: d, loading } = useAsync(() => trackDonation(q), [q])
  if (loading) return <LoadingState rows={4} label="Finding donation" />
  if (!d)
    return (
      <EmptyState title="No donation found">
        We couldn’t find a donation with that reference. Check that you copied the whole transaction hash (0x followed by 64 characters).
      </EmptyState>
    )

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
      <section aria-labelledby="journey-h" className="rounded-lg border border-line bg-paper-raised p-6 sm:p-8">
        <p className="text-sm text-ink-3">Donation to</p>
        <h2 id="journey-h" className="font-display text-2xl text-ink sm:text-3xl">
          <Link to={`/campaigns/${d.campaign.id}`} className="hover:underline">{d.campaign.title}</Link>
        </h2>
        <p className="mt-1 text-sm text-ink-2">{d.campaign.org.name}</p>
        <div className="my-6"><StageStrip d={d} /></div>
        <JourneyTimeline steps={d.journey} />
      </section>

      <aside className="flex flex-col gap-4 self-start lg:sticky lg:top-24">
        <dl className="flex flex-col divide-y divide-line rounded-lg border border-line bg-paper-raised">
          {[
            ['Amount', formatAvax(d.amount)],
            ['Share of campaign', `${(d.share * 100).toFixed(2)}%`],
            ['Share released', formatAvax(d.releasedShare, 3)],
            ['Share still locked', formatAvax(d.lockedShare, 3)],
            ['Given at', `${d.at} UTC`],
            ['Block', `#${d.block.toLocaleString('en-PK')}`],
            ['From wallet', shortHash(d.from)],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 px-4 py-3 text-sm">
              <dt className="text-ink-3">{k}</dt><dd className="text-right font-medium text-ink tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="text-xs text-ink-3">
          Donations to a campaign are pooled, so a single gift moves with the campaign’s milestones in proportion to its size. Donors are shown by
          wallet only, never by name.
        </p>
        <Button as={Link} to={`/ledger/tx/${d.tx}`} variant="secondary" size="sm">View the transaction</Button>
      </aside>
    </div>
  )
}

export default function Track() {
  const [params, setParams] = useSearchParams()
  const q = params.get('q') || ''
  const examples = trackerExamples()

  return (
    <div className="mx-auto max-w-7xl px-4 pt-12 sm:px-6">
      <header className="max-w-3xl">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-thread-text">Track a donation</p>
        <h1 className="mt-3 font-display text-4xl leading-tight font-medium tracking-tight sm:text-5xl">Where did my money go?</h1>
        <p className="mt-4 text-lg text-ink-2">Paste the transaction hash from your wallet or receipt. Anyone can follow any donation; no sign-in needed.</p>
      </header>

      <form
        role="search"
        className="mt-8 flex max-w-3xl flex-col gap-3 sm:flex-row"
        onSubmit={(e) => { e.preventDefault(); setParams({ q: new FormData(e.currentTarget).get('q').toString().trim() }) }}
      >
        <label className="relative flex-1">
          <span className="sr-only">Transaction hash or donation reference</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" aria-hidden="true" />
          <input key={q} name="q" defaultValue={q} required placeholder="0x…" className="h-12 w-full rounded-[var(--radius-seal)] border border-line-strong bg-paper-raised pr-3 pl-9 font-mono text-sm text-ink" />
        </label>
        <Button type="submit" className="h-12">Track</Button>
      </form>

      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-ink-3">
        <SampleTag /> Try a sample donation:
        {examples.map((tx) => (
          <button key={tx} type="button" onClick={() => setParams({ q: tx })} className="rounded border border-line px-2 py-0.5 font-mono text-xs text-ink-2 hover:border-ink-2 hover:text-ink">
            {shortHash(tx)}
          </button>
        ))}
      </div>

      <div className="mt-10">{q ? <Result q={q} /> : null}</div>
    </div>
  )
}
