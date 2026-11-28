import { Link, useSearchParams } from 'react-router'
import { Search } from 'lucide-react'
import useAsync from '../../lib/useAsync.js'
import { isDemoEnabled } from '../../services/demoApi.js'
import { loadTrack } from '../../services/liveTrack.js'
import { shortHash } from '../../lib/format.js'
import { useCurrency } from '../../currency/currency.jsx'
import BackLink from '../../components/ui/BackLink.jsx'
import DonationFlow from '../../components/chain/DonationFlow.jsx'
import JourneyTimeline from '../../components/ui/JourneyTimeline.jsx'
import Button from '../../components/ui/Button.jsx'
import { LoadingState, ErrorState, EmptyState } from '../../components/ui/States.jsx'

const DEMO = isDemoEnabled()

function DemoRequired() {
  return (
    <EmptyState
      level={1}
      title="Live tracking needs the demo API"
      action={<Button as={Link} to="/documentation#blockchain" variant="secondary" size="sm">Blockchain notes</Button>}
    >
      Tracking reads contract events from the local demo API, so sample data is never shown as a verified transaction. Start it with{' '}
      <code className="font-mono text-xs text-ink">npm run demo -w @amanat/server</code>, set{' '}
      <code className="font-mono text-xs text-ink">VITE_DATA_SOURCE=demo</code> in <code className="font-mono text-xs text-ink">.env.local</code>, then restart Vite. The API defaults to{' '}
      <code className="font-mono text-xs text-ink">http://127.0.0.1:8787</code>; change it with <code className="font-mono text-xs text-ink">VITE_API_URL</code> if needed.
    </EmptyState>
  )
}

function Facts({ data }) {
  const { formatMoney } = useCurrency()
  const { donated, campaign, chain } = data
  const money = campaign?.money
  const amount = donated?.args?.amount?.avax
  const items = [
    ['Donation', amount ? formatMoney(amount) : '—'],
    ['Donor wallet', donated?.args?.donor ? shortHash(donated.args.donor, 10, 8) : '—'],
    ['Block', donated?.blockNumber !== undefined ? `#${donated.blockNumber}` : '—'],
    ['Log index', donated?.logIndex ?? '—'],
    ['Transaction', donated?.txHash ? shortHash(donated.txHash, 10, 8) : '—'],
    ['Campaign donated', money?.donated?.avax ? formatMoney(money.donated.avax) : '—'],
    ['Locked in contract', money?.locked?.avax ? formatMoney(money.locked.avax) : '—'],
    ['Released to destinations', money?.released?.avax ? formatMoney(money.released.avax) : '—'],
    ['Refund pool', money?.refundPool?.avax ? formatMoney(money.refundPool.avax) : '—'],
    ['Recorded on', chain?.simulated ? 'Local test chain' : 'Contract events'],
  ]

  return (
    <dl className="flex flex-col divide-y divide-line rounded-lg border border-line bg-paper-raised">
      {items.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-4 px-4 py-3 text-sm">
          <dt className="text-ink-3">{label}</dt>
          <dd className="text-right font-medium text-ink tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

function Result({ q }) {
  const { data, loading, error, retry } = useAsync(() => (DEMO && q ? loadTrack(q) : Promise.resolve(null)), [DEMO, q])

  if (loading) return <LoadingState rows={4} label="Reading contract events" />
  if (error) {
    return <ErrorState onRetry={retry}>The demo API could not be read. {error.message}</ErrorState>
  }
  if (!data) {
    return (
      <EmptyState title="No donation found">
        Enter the full 0x transaction hash from a contract receipt, or a demo donor account id from the running API.
      </EmptyState>
    )
  }
  if (data.donor && !data.donated) {
    return (
      <EmptyState title="No donations for this account">
        {data.donor.label ?? data.donor.id} has no Donated events recorded on the local chain yet.
      </EmptyState>
    )
  }
  if (!data.donated) {
    return (
      <EmptyState title="No donation in this transaction">
        This transaction was recorded, but it contains no Donated event, so there is no donation trail to follow.
      </EmptyState>
    )
  }
  if (!data.campaign) {
    return (
      <EmptyState title="Campaign details unavailable">
        The donation was found, but its campaign could not be loaded from the demo API. Try again in a moment.
      </EmptyState>
    )
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
      <div className="flex min-w-0 flex-col gap-6">
        <BackLink to="/ledger">Back to the ledger</BackLink>
        <DonationFlow stages={data.stages} records={data.records} chain={data.chain} campaign={data.campaign} />
        <section aria-labelledby="journey-h" className="rounded-lg border border-line bg-paper-raised p-5 sm:p-6">
          <h2 id="journey-h" className="font-display text-2xl text-ink">Donation journey</h2>
          <p className="mt-1 text-sm text-ink-2">
            {data.campaign.title} · {data.campaign.organisation?.name ?? 'organisation name unavailable'}
          </p>
          <div className="mt-6">
            <JourneyTimeline steps={data.steps} />
          </div>
        </section>
      </div>

      <aside className="flex flex-col gap-4 self-start lg:sticky lg:top-24">
        <Facts data={data} />
        <p className="text-xs text-ink-3">
          Donations to a campaign are pooled. The locked and released amounts above are the campaign’s contract balances, not a claim about what any one recipient did with the money.
        </p>
        <Link to="/documentation#blockchain" className="text-sm font-semibold text-amanat underline underline-offset-4">
          How blockchain records work
        </Link>
      </aside>
    </div>
  )
}

export default function Track() {
  const [params, setParams] = useSearchParams()
  const q = params.get('q') || ''

  const header = (
    <header className="max-w-3xl">
      <p className="font-mono text-xs uppercase tracking-[0.18em] text-thread-text">Track a donation</p>
      <h1 className="mt-3 font-display text-4xl leading-tight font-medium tracking-tight sm:text-5xl">Where did my money go?</h1>
      <p className="mt-4 text-lg text-ink-2">
        Follow the contract’s own records from donation to destination. No sign-in needed.
      </p>
    </header>
  )

  if (!DEMO) {
    return (
      <div className="mx-auto max-w-7xl px-4 pt-12 sm:px-6">
        {header}
        <div className="mt-8 max-w-3xl"><DemoRequired /></div>
      </div>
    )
  }

  function onSubmit(e) {
    e.preventDefault()
    const value = new FormData(e.currentTarget).get('q')?.toString().trim() || ''
    if (value) setParams({ q: value })
  }

  return (
    <div className="mx-auto max-w-7xl px-4 pt-12 sm:px-6">
      {header}

      <form role="search" className="mt-8 flex max-w-3xl flex-col gap-3 sm:flex-row" onSubmit={onSubmit}>
        <label className="relative flex-1">
          <span className="sr-only">Transaction hash or demo donor account</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" aria-hidden="true" />
          <input
            key={q}
            name="q"
            defaultValue={q}
            required
            placeholder="0x… or donor1"
            className="h-12 w-full rounded-[var(--radius-seal)] border border-line-strong bg-paper-raised pr-3 pl-9 font-mono text-sm text-ink placeholder:font-sans placeholder:text-ink-3"
          />
        </label>
        <Button type="submit" className="h-12">Track</Button>
      </form>
      <p className="mt-3 max-w-3xl text-sm text-ink-3">
        Paste a contract transaction hash (0x followed by 64 hex characters), or a demo donor account such as <code className="font-mono">donor1</code>.
      </p>

      <div className="mt-10">
        {q ? (
          <Result q={q} />
        ) : (
          <EmptyState title="Enter a transaction hash">
            The tracker reads real contract events from the local demo API and shows nothing until you search.
          </EmptyState>
        )}
      </div>
    </div>
  )
}
