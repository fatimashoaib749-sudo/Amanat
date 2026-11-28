import { Link, useParams } from 'react-router'
import { ChevronRight, ArrowDown, Route } from 'lucide-react'
import useAsync from '../../lib/useAsync.js'
import { getTransaction, EVENT_TYPES } from '../../services/ledger.js'
import { useCurrency } from '../../currency/currency.jsx'
import EventBadge from '../../components/chain/EventBadge.jsx'
import HashChip from '../../components/ui/HashChip.jsx'
import Amount from '../../components/ui/Amount.jsx'
import Button from '../../components/ui/Button.jsx'
import { SampleTag } from '../../components/ui/Sample.jsx'
import { LoadingState, ErrorState, EmptyState } from '../../components/ui/States.jsx'

function Row({ label, children }) {
  return (
    <div className="grid gap-1 border-b border-line px-5 py-3.5 last:border-0 sm:grid-cols-[11rem_1fr] sm:gap-4">
      <dt className="text-sm text-ink-3">{label}</dt>
      <dd className="min-w-0 text-sm text-ink">{children}</dd>
    </div>
  )
}

function party(addr, e) {
  if (addr === e.to && e.type !== 'MilestoneReleased') return 'Amanat contract'
  if (e.type === 'MilestoneReleased' && addr === e.from) return 'Amanat contract'
  if (e.type === 'MilestoneReleased') return e.args?.destination
  if (['CampaignCreated', 'ProofSubmitted'].includes(e.type)) return e.campaign?.org?.name
  return 'Donor wallet'
}

export default function Transaction() {
  const { formatMoney } = useCurrency()
  const { hash } = useParams()
  const { data: e, loading, error, retry } = useAsync(() => getTransaction(hash), [hash])

  if (loading) return <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6"><LoadingState rows={5} label="Loading transaction" /></div>
  if (error) return <div className="mx-auto max-w-3xl px-4 py-16"><ErrorState onRetry={retry}>This transaction could not be loaded.</ErrorState></div>
  if (!e)
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <EmptyState level={1} title="Transaction not found" action={<Button as={Link} to="/ledger" size="sm">Back to the ledger</Button>}>
          No Amanat transaction has this hash. Transactions from other apps won’t appear here.
        </EmptyState>
      </div>
    )

  return (
    <div className="mx-auto max-w-5xl px-4 pt-8 sm:px-6">
      <nav aria-label="Breadcrumb" className="mb-6 text-sm text-ink-3">
        <ol className="flex items-center gap-1">
          <li><Link to="/ledger" className="hover:text-ink">Ledger</Link></li>
          <li aria-hidden="true"><ChevronRight className="size-3.5" /></li>
          <li aria-current="page" className="text-ink-2">Transaction</li>
        </ol>
      </nav>

      <header className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3"><EventBadge type={e.type} /><SampleTag label="Sample record" /></div>
        <h1 className="font-display text-3xl leading-tight font-medium tracking-tight text-ink sm:text-4xl">{EVENT_TYPES[e.type]?.plain ?? 'Transaction'}</h1>
      </header>

      <section aria-label="What moved" className="mt-8 flex flex-col items-stretch gap-2 rounded-lg border border-line bg-paper-raised p-5 sm:flex-row sm:items-center">
        <div className="flex-1"><p className="text-xs uppercase tracking-wider text-ink-3">From</p><p className="font-semibold text-ink">{party(e.from, e)}</p></div>
        <div className="flex items-center justify-center gap-2 text-thread-text">
          <ArrowDown className="size-5 sm:-rotate-90" aria-hidden="true" />
          {e.value ? <span className="font-display text-xl">{formatMoney(e.value)}</span> : <span className="text-sm text-ink-3">no money moved</span>}
        </div>
        <div className="flex-1 sm:text-right"><p className="text-xs uppercase tracking-wider text-ink-3">To</p><p className="font-semibold text-ink">{party(e.to, e)}</p></div>
      </section>

      <p className="mt-6 text-sm text-ink-2">
        This record shows what the contract logged for this event;{' '}
        <Link to="/documentation#blockchain" className="font-medium text-amanat underline underline-offset-2">see what that proves</Link>.
      </p>

      <dl className="mt-6 overflow-hidden rounded-lg border border-line bg-paper-raised">
        <Row label="Transaction hash"><HashChip value={e.tx} sample /></Row>
        <Row label="Block"><span className="font-mono tabular-nums">#{e.block?.toLocaleString('en-PK') ?? '—'}</span></Row>
        <Row label="Timestamp"><span className="tabular-nums">{e.at} UTC</span></Row>
        <Row label="From"><HashChip kind="address" value={e.from} sample /></Row>
        <Row label="To"><HashChip kind="address" value={e.to} sample /></Row>
        <Row label="Value">{e.value ? <Amount avax={e.value} size="sm" /> : formatMoney(0)}</Row>
        <Row label="Campaign">
          {e.campaign?.id ? <Link to={`/campaigns/${e.campaign.id}`} className="text-amanat underline underline-offset-2">{e.campaign.title}</Link> : 'Campaign'}{' '}
          <span className="text-ink-3">· {e.campaign?.org?.name}</span>
        </Row>
        {e.args && (
          <Row label="Event data">
            <ul className="flex flex-col gap-1.5 font-mono text-[0.8125rem]">
              {Object.entries(e.args).map(([k, v]) => (
                <li key={k} className="flex flex-wrap items-center gap-2"><span className="text-ink-3">{k}:</span>
                  {String(v).startsWith('0x') ? <HashChip value={String(v)} sample /> : <span className="text-ink">{String(v)}</span>}</li>
              ))}
            </ul>
          </Row>
        )}
      </dl>

      {e.type === 'Donated' && (
        <div className="mt-8"><Button as={Link} to={`/track?q=${e.tx}`}><Route className="size-4" aria-hidden="true" /> Follow this donation</Button></div>
      )}
    </div>
  )
}
