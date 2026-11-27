import { Link, useParams } from 'react-router'
import { ChevronRight, ArrowDown, Route, Check, Minus } from 'lucide-react'
import useAsync from '../../lib/useAsync.js'
import { getTransaction, EVENT_TYPES } from '../../services/ledger.js'
import { formatAvax } from '../../lib/format.js'
import EventBadge from '../../components/chain/EventBadge.jsx'
import HashChip from '../../components/ui/HashChip.jsx'
import Amount from '../../components/ui/Amount.jsx'
import Button from '../../components/ui/Button.jsx'
import { SampleTag } from '../../components/ui/Sample.jsx'
import { LoadingState, ErrorState, EmptyState } from '../../components/ui/States.jsx'

const MEANING = {
  CampaignCreated: { proves: 'The campaign’s goal, milestones and destination wallets were fixed at this moment.', not: 'That the organisation will complete the work.' },
  Donated: { proves: 'This amount left the donor’s wallet and is held by the contract.', not: 'How it will be spent. That depends on later milestones.' },
  ProofSubmitted: { proves: 'The organisation committed to one specific evidence file, by its fingerprint.', not: 'That the evidence is genuine. Nobody has reviewed it yet.' },
  VoteCast: { proves: 'A donor to this campaign objected, with weight equal to what they gave.', not: 'That the evidence is wrong. It is one donor’s judgement.' },
  MilestoneReleased: { proves: 'The contract paid this destination directly, this amount, at this time.', not: 'That goods were delivered or the money was spent well.' },
}

function Row({ label, children }) {
  return (
    <div className="grid gap-1 border-b border-line px-5 py-3.5 last:border-0 sm:grid-cols-[11rem_1fr] sm:gap-4">
      <dt className="text-sm text-ink-3">{label}</dt>
      <dd className="min-w-0 text-sm text-ink">{children}</dd>
    </div>
  )
}

function party(addr, e) {
  if (addr === e.to && (e.type !== 'MilestoneReleased')) return 'Amanat contract'
  if (e.type === 'MilestoneReleased' && addr === e.from) return 'Amanat contract'
  if (e.type === 'MilestoneReleased') return e.args.destination
  if (['CampaignCreated', 'ProofSubmitted'].includes(e.type)) return e.campaign.org.name
  return 'Donor wallet'
}

export default function Transaction() {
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

  const meaning = MEANING[e.type]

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
        <div className="flex flex-wrap items-center gap-3"><EventBadge type={e.type} /><SampleTag label="Simulated transaction" /></div>
        <h1 className="font-display text-3xl leading-tight font-medium tracking-tight text-ink sm:text-4xl">{EVENT_TYPES[e.type].plain}</h1>
      </header>

      {/* Plain-language flow */}
      <section aria-label="What moved" className="mt-8 flex flex-col items-stretch gap-2 rounded-lg border border-line bg-paper-raised p-5 sm:flex-row sm:items-center">
        <div className="flex-1"><p className="text-xs uppercase tracking-wider text-ink-3">From</p><p className="font-semibold text-ink">{party(e.from, e)}</p></div>
        <div className="flex items-center justify-center gap-2 text-thread-text">
          <ArrowDown className="size-5 sm:-rotate-90" aria-hidden="true" />
          {e.value ? <span className="font-display text-xl">{formatAvax(e.value)}</span> : <span className="text-sm text-ink-3">no money moved</span>}
        </div>
        <div className="flex-1 sm:text-right"><p className="text-xs uppercase tracking-wider text-ink-3">To</p><p className="font-semibold text-ink">{party(e.to, e)}</p></div>
      </section>

      <dl className="mt-6 overflow-hidden rounded-lg border border-line bg-paper-raised">
        <Row label="Transaction hash"><HashChip value={e.tx} sample /></Row>
        <Row label="Status"><span className="text-ink-2">Simulated. Not submitted to any network.</span></Row>
        <Row label="Block"><span className="font-mono tabular-nums">#{e.block.toLocaleString('en-PK')}</span> <span className="text-ink-3">(simulated)</span></Row>
        <Row label="Timestamp"><span className="tabular-nums">{e.at} UTC</span></Row>
        <Row label="From"><HashChip kind="address" value={e.from} sample /></Row>
        <Row label="To"><HashChip kind="address" value={e.to} sample /></Row>
        <Row label="Value">{e.value ? <Amount avax={e.value} size="sm" /> : '0 AVAX'}</Row>
        <Row label="Campaign"><Link to={`/campaigns/${e.campaignId}`} className="text-amanat underline underline-offset-2">{e.campaign.title}</Link> <span className="text-ink-3">· {e.campaign.org.name}</span></Row>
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
        <Row label="On Snowtrace"><span className="text-ink-3">Available once the contract is deployed. Simulated transactions have no explorer page.</span></Row>
      </dl>

      <section aria-labelledby="meaning-h" className="mt-8 grid gap-4 sm:grid-cols-2">
        <h2 id="meaning-h" className="sr-only">What this transaction means</h2>
        <div className="flex gap-3 rounded-lg border border-line bg-paper-raised p-5"><Check className="mt-0.5 size-5 shrink-0 text-amanat" aria-hidden="true" /><div><h3 className="font-semibold text-ink">This proves</h3><p className="mt-1 text-sm text-ink-2">{meaning.proves}</p></div></div>
        <div className="flex gap-3 rounded-lg border border-line bg-paper-raised p-5"><Minus className="mt-0.5 size-5 shrink-0 text-ink-3" aria-hidden="true" /><div><h3 className="font-semibold text-ink">It doesn’t prove</h3><p className="mt-1 text-sm text-ink-2">{meaning.not}</p></div></div>
      </section>

      {e.type === 'Donated' && (
        <div className="mt-8"><Button as={Link} to={`/track?q=${e.tx}`}><Route className="size-4" aria-hidden="true" /> Follow this donation</Button></div>
      )}
    </div>
  )
}
