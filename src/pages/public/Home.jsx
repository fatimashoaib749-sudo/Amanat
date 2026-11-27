import { Link } from 'react-router'
import { ArrowRight, BadgeCheck, ChevronDown } from 'lucide-react'
import useAsync from '../../lib/useAsync.js'
import { getCampaigns, getOrganisations, getPlatformStats } from '../../services/index.js'
import { formatAvax } from '../../lib/format.js'
import Button from '../../components/ui/Button.jsx'
import StatusBadge from '../../components/ui/StatusBadge.jsx'
import { SampleTag } from '../../components/ui/Sample.jsx'
import { LoadingState, ErrorState } from '../../components/ui/States.jsx'
import PatternRule from '../../components/brand/PatternRule.jsx'
import ThreadHero from '../../components/public/ThreadHero.jsx'
import CampaignRow from '../../components/public/CampaignRow.jsx'
import RefundSplit from '../../components/public/RefundSplit.jsx'
import { FAQ } from '../../content/faq.js'

function Kicker({ children }) {
  return <p className="font-mono text-xs uppercase tracking-[0.18em] text-thread-text">{children}</p>
}

function SectionHead({ kicker, title, children, action }) {
  return (
    <div className="mb-10 flex flex-wrap items-end justify-between gap-6">
      <div className="max-w-2xl">
        <Kicker>{kicker}</Kicker>
        <h2 className="mt-3 font-display text-3xl leading-tight font-medium tracking-tight text-ink sm:text-[2.5rem]">{title}</h2>
        {children && <p className="mt-4 text-lg text-ink-2">{children}</p>}
      </div>
      {action}
    </div>
  )
}

const STEPS = [
  { n: '01', title: 'You give', body: 'Pick a campaign and donate from your wallet, in Pakistan or abroad.', status: 'donated' },
  { n: '02', title: 'The contract holds it', body: 'Your money waits in the smart contract’s own address. Not ours, not the charity’s.', status: 'locked' },
  { n: '03', title: 'Proof comes first', body: 'The charity uploads a receipt or photo for each step. Donors can object if it looks wrong.', status: 'proof_submitted' },
  { n: '04', title: 'Paid to the destination', body: 'The contract pays the shop, hospital or school directly. The charity never touches cash.', status: 'released' },
]

function Stats() {
  const { data, loading, error, retry } = useAsync(getPlatformStats, [])
  if (loading) return <LoadingState rows={1} />
  if (error) return <ErrorState onRetry={retry}>Platform totals could not be loaded.</ErrorState>
  const items = [
    ['Raised', formatAvax(data.raised, 1)],
    ['Locked in contract', formatAvax(data.locked, 1)],
    ['Released to destinations', formatAvax(data.released, 1)],
    ['Campaigns', data.campaigns],
    ['Verified organisations', data.verifiedOrgs],
  ]
  return (
    <div>
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line md:grid-cols-5">
        {items.map(([k, v]) => (
          <div key={k} className="flex flex-col gap-1 bg-paper-raised p-5">
            <dt className="text-xs font-medium uppercase tracking-wider text-ink-3">{k}</dt>
            <dd className="font-display text-2xl text-ink tabular-nums sm:text-[1.75rem]">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 flex flex-wrap items-center gap-2 text-xs text-ink-3">
        <SampleTag /> Totals are calculated from the sample campaigns on this site. “Spent” is not shown: it needs evidence, not just a payment.
      </p>
    </div>
  )
}

function Featured() {
  const { data, loading, error, retry } = useAsync(() => getCampaigns({ status: 'active' }), [])
  if (loading) return <LoadingState rows={3} />
  if (error) return <ErrorState onRetry={retry}>Campaigns could not be loaded.</ErrorState>
  return (
    <div className="grid gap-5 lg:grid-cols-1">
      {data.slice(0, 3).map((c) => <CampaignRow key={c.id} campaign={c} />)}
    </div>
  )
}

function Completed() {
  const { data, loading } = useAsync(() => getCampaigns({ status: 'completed' }), [])
  if (loading) return <LoadingState rows={2} />
  return (
    <ul className="divide-y divide-line rounded-lg border border-line bg-paper-raised">
      {data.map((c) => (
        <li key={c.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Link to={`/campaigns/${c.id}`} className="font-display text-lg text-ink hover:underline">{c.title}</Link>
            <p className="text-sm text-ink-3">{c.org.name} · {formatAvax(c.money.released)} released</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <StatusBadge status="campaign_completed" size="sm" />
            <StatusBadge status={c.audit.status} size="sm" />
          </div>
        </li>
      ))}
    </ul>
  )
}

function OrgStrip() {
  const { data, loading } = useAsync(getOrganisations, [])
  if (loading) return <LoadingState rows={2} />
  return (
    <ul className="grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
      {data.map((o) => (
        <li key={o.id} className="bg-paper-raised">
          <Link to={`/organisations/${o.id}`} className="flex h-full flex-col gap-2 p-5 hover:bg-paper-sunken">
            <span className="flex items-start justify-between gap-3">
              <span className="font-semibold text-ink">{o.name}</span>
              {o.verification === 'org_verified' && <BadgeCheck className="size-5 shrink-0 text-amanat" aria-label="Verified" />}
            </span>
            <span className="text-sm text-ink-3">{o.city}, {o.province}</span>
            <span className="mt-auto pt-2"><StatusBadge status={o.verification} size="sm" /></span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

export default function Home() {
  return (
    <>
      {/* Hero */}
      <section className="mx-auto grid max-w-7xl items-center gap-12 px-4 pt-14 pb-20 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:pt-20">
        <div>
          <p lang="ur" dir="rtl" className="font-urdu-display text-2xl text-amanat sm:text-3xl" style={{ lineHeight: 1.8 }}>
            امانت، پوری ایمانداری سے
          </p>
          <h1 className="mt-2 font-display text-[2.75rem] leading-[1.04] font-medium tracking-tight text-ink sm:text-6xl lg:text-[4.25rem]">
            Every rupee,<br />followed home.
          </h1>
          <p className="mt-6 max-w-xl text-lg text-ink-2 sm:text-xl">
            Amanat is a charity hub for Pakistan where your donation is held by code, paid step by step to the shop, hospital or school doing the
            work, and shown to everyone along the way.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button as={Link} to="/campaigns" size="lg">Find a campaign <ArrowRight className="size-4" aria-hidden="true" /></Button>
            <Button as={Link} to="/how-it-works" size="lg" variant="secondary">How your money moves</Button>
          </div>
        </div>
        <ThreadHero />
      </section>

      <div className="mx-auto max-w-7xl px-4 sm:px-6"><Stats /></div>

      {/* How it works */}
      <section className="mx-auto max-w-7xl px-4 pt-24 sm:px-6">
        <SectionHead kicker="How it works" title="We don’t ask you to trust us. The code holds the money.">
          Four steps, each one public. You don’t need to understand blockchain to follow them.
        </SectionHead>
        <ol className="grid gap-px overflow-hidden rounded-lg border border-line bg-line md:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s) => (
            <li key={s.n} className="flex flex-col gap-3 bg-paper-raised p-6">
              <span className="font-mono text-sm text-thread-text">{s.n}</span>
              <h3 className="font-display text-xl text-ink">{s.title}</h3>
              <p className="text-sm text-ink-2">{s.body}</p>
              <span className="mt-auto pt-2"><StatusBadge status={s.status} size="sm" /></span>
            </li>
          ))}
        </ol>
      </section>

      {/* Featured campaigns */}
      <section className="mx-auto max-w-7xl px-4 pt-24 sm:px-6">
        <SectionHead
          kicker="Give now"
          title="Campaigns raising money"
          action={<Button as={Link} to="/campaigns" variant="secondary">All campaigns <ArrowRight className="size-4" aria-hidden="true" /></Button>}
        >
          Each bar shows where the money is right now: released to a destination, or still locked in the contract.
        </SectionHead>
        <Featured />
      </section>

      {/* Plain-language transparency */}
      <section className="mt-24 bg-paper-sunken py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionHead kicker="Plain words" title="Three words we never mix up">
            A payment is not proof of delivery, and a delivery is not an audit. Amanat shows each one separately, and the badge’s shape tells you who
            is vouching for it.
          </SectionHead>
          <div className="grid gap-6 md:grid-cols-3">
            {[
              ['released', 'Released', 'The contract paid the destination. Anyone can check this on the blockchain.'],
              ['redeemed', 'Delivered', 'A family’s code was redeemed at the shop, so a delivery was recorded on chain.'],
              ['audit_passed', 'Audited', 'An independent person reconciled the payments against the evidence. This is a human judgement, made off chain.'],
            ].map(([st, h, body]) => (
              <div key={st} className="flex flex-col gap-4 rounded-lg border border-line bg-paper-raised p-6">
                <StatusBadge status={st} showSource />
                <h3 className="font-display text-2xl text-ink">{h}</h3>
                <p className="text-ink-2">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Refund promise */}
      <section className="mx-auto max-w-7xl px-4 pt-24 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.1fr] lg:items-center">
          <div>
            <Kicker>Refunds, honestly</Kicker>
            <h2 className="mt-3 font-display text-3xl leading-tight font-medium tracking-tight sm:text-[2.5rem]">What we can return, and what we can’t.</h2>
            <p className="mt-4 text-lg text-ink-2">
              If donors freeze a campaign, money still locked in the contract can come back to them. Money already paid out cannot be pulled back
              by code, which is why Amanat pays only after proof.
            </p>
            <Button as={Link} to="/how-it-works#refunds" variant="quiet" className="mt-6 -ml-5">Read how refunds work <ArrowRight className="size-4" aria-hidden="true" /></Button>
          </div>
          <RefundSplit compact />
        </div>
      </section>

      {/* Organisations */}
      <section className="mx-auto max-w-7xl px-4 pt-24 sm:px-6">
        <SectionHead
          kicker="The hub"
          title="Organisations, checked before they raise"
          action={<Button as={Link} to="/organisations" variant="secondary">Directory <ArrowRight className="size-4" aria-hidden="true" /></Button>}
        >
          Small, honest charities can earn trust through proof instead of fame. Applications are reviewed before an organisation can create a
          campaign.
        </SectionHead>
        <OrgStrip />
      </section>

      {/* Map and records */}
      <section className="mx-auto max-w-7xl px-4 pt-24 sm:px-6">
        <SectionHead kicker="See for yourself" title="Places, flows and paperwork, all public" />
        <div className="grid gap-5 md:grid-cols-3">
          {[
            ['/map', 'Impact map', 'Campaigns by district and organisations by city, across Pakistan. Never a family’s home.'],
            ['/transparency', 'Transparency in Motion', 'Watch donated money flow from the contract to the shops, hospitals and schools it pays.'],
            ['/library', 'Reports and audits', 'Evidence fingerprints, financial records and audit reports, with who stands behind each.'],
          ].map(([to, h, b]) => (
            <Link key={to} to={to} className="group flex flex-col gap-3 rounded-lg border border-line bg-paper-raised p-6 hover:border-line-strong hover:shadow-1">
              <span className="inline-flex items-center gap-1 font-display text-xl text-ink">{h} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" /></span>
              <span className="text-sm text-ink-2">{b}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Completed */}
      <section className="mx-auto max-w-7xl px-4 pt-24 sm:px-6">
        <SectionHead kicker="Finished work" title="Completed does not mean audited">
          When every milestone has been released, a campaign is complete. Its audit is a separate step, and we show it separately.
        </SectionHead>
        <Completed />
      </section>

      {/* FAQ excerpt */}
      <section className="mx-auto max-w-4xl px-4 pt-24 sm:px-6">
        <SectionHead kicker="Questions" title="Before you give" />
        <div className="divide-y divide-line border-y border-line">
          {FAQ.slice(0, 4).map((q) => (
            <details key={q.q} className="group py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-medium text-ink">
                {q.q}
                <ChevronDown className="size-5 shrink-0 text-ink-3 transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <p className="mt-3 max-w-prose text-ink-2">{q.a}</p>
            </details>
          ))}
        </div>
        <Button as={Link} to="/faq" variant="quiet" className="mt-6 -ml-5">All questions <ArrowRight className="size-4" aria-hidden="true" /></Button>
      </section>

      {/* Closing */}
      <section className="mx-auto max-w-7xl px-4 pt-24 sm:px-6">
        <div className="relative overflow-hidden rounded-xl bg-amanat px-6 py-14 text-on-amanat sm:px-12">
          <h2 className="max-w-2xl font-display text-3xl leading-tight font-medium sm:text-5xl">Charity that runs on proof, not just trust.</h2>
          <p lang="ur" dir="rtl" className="mt-4 text-right font-urdu-display text-2xl opacity-90 sm:text-left" style={{ lineHeight: 1.8 }}>
            ثبوت کے ساتھ خیرات
          </p>
          <div className="mt-8"><Button as={Link} to="/campaigns" size="lg" variant="secondary">Find a campaign</Button></div>
        </div>
        <PatternRule className="mt-6" />
      </section>
    </>
  )
}
