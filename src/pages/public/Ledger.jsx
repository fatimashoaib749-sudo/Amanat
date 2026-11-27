import { Link, useNavigate, useSearchParams } from 'react-router'
import { Search, ChevronLeft, ChevronRight, Boxes } from 'lucide-react'
import useAsync from '../../lib/useAsync.js'
import { getLedger, getNetworkStats, EVENT_TYPES } from '../../services/ledger.js'
import { formatAvax, shortHash } from '../../lib/format.js'
import EventBadge from '../../components/chain/EventBadge.jsx'
import HashChip from '../../components/ui/HashChip.jsx'
import Button from '../../components/ui/Button.jsx'
import { SampleTag } from '../../components/ui/Sample.jsx'
import { LoadingState, ErrorState, EmptyState } from '../../components/ui/States.jsx'

const TX = /^0x[0-9a-fA-F]{64}$/

function Stats() {
  const { data, loading } = useAsync(getNetworkStats, [])
  if (loading) return <LoadingState rows={1} />
  const items = [
    ['Transactions', data.transactions.toLocaleString('en-PK')],
    ['Donations', data.donations.toLocaleString('en-PK')],
    ['Donor wallets', data.wallets.toLocaleString('en-PK')],
    ['Releases', data.releases],
    ['Latest block', `#${data.latestBlock.toLocaleString('en-PK')}`],
  ]
  return (
    <div className="flex flex-col gap-3">
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line md:grid-cols-5">
        {items.map(([k, v]) => (
          <div key={k} className="bg-paper-raised p-4">
            <dt className="text-xs font-medium uppercase tracking-wider text-ink-3">{k}</dt>
            <dd className="mt-1 font-display text-2xl text-ink tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap items-center gap-3 text-sm text-ink-2">
        <span>Contract</span>
        <HashChip kind="address" value={data.contract.address} sample />
        <span className="text-ink-3">{data.contract.network}</span>
      </div>
    </div>
  )
}

export default function Ledger() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const type = params.get('type') || ''
  const q = params.get('q') || ''
  const page = Math.max(1, Number(params.get('page')) || 1)

  const set = (patch) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(patch)) v ? next.set(k, v) : next.delete(k)
    if (!('page' in patch)) next.delete('page')
    setParams(next, { replace: true })
  }

  const { data, loading, error, retry } = useAsync(() => getLedger({ type, q, page }), [type, q, page])

  function onSearch(e) {
    e.preventDefault()
    const v = new FormData(e.currentTarget).get('q').toString().trim()
    if (TX.test(v)) navigate(`/ledger/tx/${v}`)
    else set({ q: v })
  }

  return (
    <div className="mx-auto max-w-7xl px-4 pt-12 sm:px-6">
      <header className="max-w-3xl">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-thread-text">Amanat Ledger</p>
        <h1 className="mt-3 font-display text-4xl leading-tight font-medium tracking-tight sm:text-5xl">Every transaction, in the open</h1>
        <p className="mt-4 text-lg text-ink-2">
          Everything Amanat’s smart contract records: donations, evidence, votes and releases. Search by transaction hash, wallet, block number,
          campaign or organisation.
        </p>
      </header>

      <div className="mt-10"><Stats /></div>

      <form role="search" onSubmit={onSearch} className="mt-8 flex flex-col gap-3 sm:flex-row">
        <label className="relative flex-1">
          <span className="sr-only">Search the ledger</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" aria-hidden="true" />
          <input key={q} name="q" defaultValue={q} placeholder="0x… transaction or wallet, block number, campaign, organisation"
            className="h-12 w-full rounded-[var(--radius-seal)] border border-line-strong bg-paper-raised pr-3 pl-9 font-mono text-sm text-ink placeholder:font-sans placeholder:text-ink-3" />
        </label>
        <Button type="submit" size="md" className="h-12">Search</Button>
        {q && <Button variant="quiet" className="h-12" onClick={() => set({ q: '' })}>Clear</Button>}
      </form>

      <div role="group" aria-label="Filter by event type" className="mt-5 flex flex-wrap gap-2">
        {[['', 'All events'], ...Object.entries(EVENT_TYPES).map(([k, v]) => [k, v.label])].map(([k, l]) => (
          <button key={l} type="button" aria-pressed={type === k} onClick={() => set({ type: k })}
            className={`rounded-full border px-3.5 py-1.5 text-sm font-medium ${type === k ? 'border-ink bg-ink text-paper' : 'border-line-strong bg-paper-raised text-ink-2 hover:text-ink'}`}>
            {l}
          </button>
        ))}
      </div>

      <div className="mt-6">
        {loading ? <LoadingState rows={6} label="Loading ledger" /> : error ? <ErrorState onRetry={retry}>The ledger could not be loaded.</ErrorState> : data.total === 0 ? (
          <EmptyState title="No matching transactions">Check the hash or try a campaign or organisation name.</EmptyState>
        ) : (
          <>
            <p aria-live="polite" className="mb-3 flex flex-wrap items-center gap-2 text-sm text-ink-3">
              {data.total.toLocaleString('en-PK')} transaction{data.total === 1 ? '' : 's'} · newest first <SampleTag label="Simulated ledger" />
            </p>
            <div className="overflow-x-auto rounded-lg border border-line">
              <table className="w-full min-w-[60rem] text-sm">
                <caption className="sr-only">Contract transactions</caption>
                <thead className="bg-paper-sunken text-left text-xs uppercase tracking-wider text-ink-3">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 font-medium">Transaction</th>
                    <th scope="col" className="px-4 py-2.5 font-medium">Event</th>
                    <th scope="col" className="px-4 py-2.5 font-medium">Block</th>
                    <th scope="col" className="px-4 py-2.5 font-medium">Time (UTC)</th>
                    <th scope="col" className="px-4 py-2.5 font-medium">Campaign</th>
                    <th scope="col" className="px-4 py-2.5 font-medium">From → To</th>
                    <th scope="col" className="px-4 py-2.5 text-right font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line bg-paper-raised">
                  {data.rows.map((e) => (
                    <tr key={e.tx} className="hover:bg-paper-sunken">
                      <td className="px-4 py-3"><Link to={`/ledger/tx/${e.tx}`} className="font-mono text-[0.8125rem] text-amanat underline-offset-2 hover:underline">{shortHash(e.tx, 8, 6)}</Link></td>
                      <td className="px-4 py-3"><EventBadge type={e.type} /></td>
                      <td className="px-4 py-3 font-mono text-[0.8125rem] text-ink-2 tabular-nums">{e.block.toLocaleString('en-PK')}</td>
                      <td className="px-4 py-3 text-ink-2 tabular-nums">{e.at}</td>
                      <td className="max-w-[14rem] truncate px-4 py-3"><Link to={`/campaigns/${e.campaignId}`} className="text-ink hover:underline" title={e.campaign.title}>{e.campaign.title}</Link></td>
                      <td className="px-4 py-3 font-mono text-[0.8125rem] text-ink-3">{shortHash(e.from)} → {shortHash(e.to)}</td>
                      <td className="px-4 py-3 text-right font-medium text-ink tabular-nums">{e.value ? formatAvax(e.value) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <nav aria-label="Ledger pages" className="mt-4 flex items-center justify-between text-sm">
              <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => set({ page: String(page - 1) })}><ChevronLeft className="size-4" aria-hidden="true" /> Newer</Button>
              <span className="text-ink-3">Page {page} of {data.pages}</span>
              <Button variant="secondary" size="sm" disabled={page >= data.pages} onClick={() => set({ page: String(page + 1) })}>Older <ChevronRight className="size-4" aria-hidden="true" /></Button>
            </nav>
          </>
        )}
      </div>

      <aside className="mt-12 flex gap-4 rounded-lg border border-dashed border-line-strong p-5 text-sm text-ink-2">
        <Boxes className="mt-0.5 size-5 shrink-0 text-ink-3" aria-hidden="true" />
        <p>
          <strong className="text-ink">About blocks.</strong> On Avalanche, transactions are grouped into blocks, each confirmed within seconds. The block
          numbers here are simulated to show how the ledger will read. Once the contract is deployed, every row will link to the same transaction on
          Snowtrace, Avalanche’s public explorer, so you never have to take Amanat’s word for it.
        </p>
      </aside>
    </div>
  )
}
