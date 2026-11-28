import { Link } from 'react-router'
import { ArrowRight, BadgeCheck, ChevronDown } from 'lucide-react'
import useAsync from '../../lib/useAsync.js'
import { getCampaigns, getOrganisations, getPlatformStats } from '../../services/index.js'
import { useCurrency } from '../../currency/currency.jsx'
import Button from '../../components/ui/Button.jsx'
import StatusBadge from '../../components/ui/StatusBadge.jsx'
import { SampleTag } from '../../components/ui/Sample.jsx'
import { LoadingState, ErrorState } from '../../components/ui/States.jsx'
import PatternRule from '../../components/brand/PatternRule.jsx'
import ThreadHero from '../../components/public/ThreadHero.jsx'
import CampaignRow from '../../components/public/CampaignRow.jsx'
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

function Stats() {
  const { data, loading, error, retry } = useAsync(getPlatformStats, [])
  const { formatMoney } = useCurrency()
  if (loading) return <LoadingState rows={1} />
  if (error) return <ErrorState onRetry={retry}>Platform totals could not be loaded.</ErrorState>
  const items = [
    ['Raised', formatMoney(data.raised, 1)],
    ['Locked in contract', formatMoney(data.locked, 1)],
    ['Released to destinations', formatMoney(data.released, 1)],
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
        <SampleTag /> Totals come from the sample campaigns shown here; there is no live blockchain activity.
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

function OrgStrip() {
  const { data, loading, error, retry } = useAsync(getOrganisations, [])
  if (loading) return <LoadingState rows={2} />
  if (error) return <ErrorState onRetry={retry}>Organisations could not be loaded.</ErrorState>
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
      <section className="mx-auto grid max-w-7xl items-center gap-12 px-4 pt-14 pb-20 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:pt-20">
        <div>
          <p lang="ur" dir="rtl" className="font-urdu-display text-2xl text-amanat sm:text-3xl" style={{ lineHeight: 1.8 }}>
            امانت، پوری ایمانداری سے
          </p>
          <h1 className="mt-2 font-display text-[2.75rem] leading-[1.04] font-medium tracking-tight text-ink sm:text-6xl lg:text-[4.25rem]">
            Every rupee,<br />followed home.
          </h1>
          <p className="mt-6 max-w-xl text-lg text-ink-2 sm:text-xl">
            Amanat holds your donation in a smart contract, pays each milestone directly to the destination, and shows the evidence to everyone.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button as={Link} to="/campaigns" size="lg">Find a campaign <ArrowRight className="size-4" aria-hidden="true" /></Button>
            <Button as={Link} to="/how-it-works" size="lg" variant="secondary">How your money moves</Button>
          </div>
        </div>
        <ThreadHero />
      </section>

      <div className="mx-auto max-w-7xl px-4 sm:px-6"><Stats /></div>

      <section className="mx-auto max-w-7xl px-4 pt-24 sm:px-6">
        <SectionHead
          kicker="Give now"
          title="Campaigns raising money"
          action={<Button as={Link} to="/campaigns" variant="secondary">All campaigns <ArrowRight className="size-4" aria-hidden="true" /></Button>}
        >
          Each bar shows what is still locked and what has been paid to a destination.
        </SectionHead>
        <Featured />
      </section>

      <section className="mx-auto max-w-7xl px-4 pt-24 sm:px-6">
        <SectionHead
          kicker="The hub"
          title="Organisations you can check"
          action={<Button as={Link} to="/organisations" variant="secondary">Directory <ArrowRight className="size-4" aria-hidden="true" /></Button>}
        >
          Registration is checked before an organisation can create a campaign.
        </SectionHead>
        <OrgStrip />
      </section>

      <section className="mx-auto max-w-4xl px-4 pt-24 sm:px-6">
        <SectionHead kicker="Questions" title="Before you give" />
        <div className="divide-y divide-line border-y border-line">
          {FAQ.slice(0, 3).map((q) => (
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
