import { Link, useParams } from 'react-router'
import { ChevronRight, MapPin, BadgeCheck, Store, Building2, School, Truck, Package } from 'lucide-react'
import useAsync from '../../lib/useAsync.js'
import { getCampaign } from '../../services/index.js'
import { DOMAINS } from '../../data/domains.js'
import { formatAvax } from '../../lib/format.js'
import CampaignVisual from '../../components/public/CampaignVisual.jsx'
import DonatePanel from '../../components/public/DonatePanel.jsx'
import StatusBadge from '../../components/ui/StatusBadge.jsx'
import HashChip from '../../components/ui/HashChip.jsx'
import Amount from '../../components/ui/Amount.jsx'
import { SampleTag } from '../../components/ui/Sample.jsx'
import { LoadingState, ErrorState, EmptyState } from '../../components/ui/States.jsx'
import Button from '../../components/ui/Button.jsx'

const DEST_ICON = { 'Ration shop': Store, Hospital: Building2, School, 'Transport company': Truck, Supplier: Package }

function Block({ title, kicker, children, id }) {
  return (
    <section aria-labelledby={id} className="border-t border-line pt-10">
      {kicker && <p className="font-mono text-xs uppercase tracking-[0.18em] text-thread-text">{kicker}</p>}
      <h2 id={id} className="mt-2 mb-6 font-display text-2xl font-medium text-ink sm:text-3xl">{title}</h2>
      {children}
    </section>
  )
}

function Milestone({ m, funded }) {
  const DIcon = DEST_ICON[m.destination.type] ?? Package
  const funding =
    m.state === 'released' ? null : funded >= m.amount ? 'Fully funded' : funded > 0 ? `Partly funded: ${formatAvax(funded)} of ${formatAvax(m.amount)}` : 'Not funded yet'

  return (
    <li className="relative grid gap-4 rounded-lg border border-line bg-paper-raised p-5 sm:grid-cols-[3rem_1fr]">
      <span className="flex size-12 items-center justify-center rounded-[var(--radius-seal)] border border-line-strong font-display text-xl text-ink-2">{m.index}</span>
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-xl text-ink">{m.title}</h3>
            <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-ink-2">
              <DIcon className="size-4 text-ink-3" aria-hidden="true" />
              Paid directly to <span className="font-medium text-ink">{m.destination.name}</span> <span className="text-ink-3">({m.destination.type})</span>
            </p>
          </div>
          <Amount avax={m.amount} size="md" />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {m.state === 'allocated' && <StatusBadge status="allocated" size="sm" />}
          {m.proof && <StatusBadge status="proof_submitted" size="sm" />}
          {m.state === 'objection_open' && <StatusBadge status="objection_open" size="sm" />}
          {m.state === 'frozen' && <StatusBadge status="frozen" size="sm" />}
          {m.state === 'released' && <StatusBadge status="released" size="sm" />}
          {funding && <span className="text-xs text-ink-3">{funding}</span>}
        </div>

        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[9rem_1fr]">
          <dt className="text-ink-3">Destination wallet</dt>
          <dd><HashChip kind="address" value={m.destination.wallet} sample /></dd>
          {m.proof && (
            <>
              <dt className="text-ink-3">Evidence</dt>
              <dd className="flex flex-col gap-1">
                <span className="text-ink-2">{m.proof.label} · submitted {m.proof.submittedAt}</span>
                <HashChip label="Fingerprint" value={m.proof.hash} sample />
                <span className="text-xs text-ink-3">Submitted by the organisation. Not reviewed by anyone yet.</span>
              </dd>
            </>
          )}
          {m.objectionEnds && (
            <>
              <dt className="text-ink-3">Objections close</dt>
              <dd className="text-ink-2">{m.objectionEnds} <span className="text-ink-3">(48-hour window, example value)</span></dd>
            </>
          )}
          {m.releaseTx && (
            <>
              <dt className="text-ink-3">Released</dt>
              <dd className="flex flex-col gap-1">
                <span className="text-ink-2">{m.releasedAt}</span>
                <HashChip label="Transaction" value={m.releaseTx} sample />
              </dd>
            </>
          )}
        </dl>

        {m.frozenNote && <p className="rounded-md border border-alert bg-alert-soft p-3 text-sm text-ink">{m.frozenNote}</p>}
      </div>
    </li>
  )
}

export default function Campaign() {
  const { id } = useParams()
  const { data: c, loading, error, retry } = useAsync(() => getCampaign(id), [id])

  if (loading) return <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6"><LoadingState rows={5} label="Loading campaign" /></div>
  if (error) return <div className="mx-auto max-w-3xl px-4 py-16"><ErrorState onRetry={retry}>This campaign could not be loaded.</ErrorState></div>
  if (!c)
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <EmptyState level={1} title="Campaign not found" action={<Button as={Link} to="/campaigns" size="sm">See all campaigns</Button>}>
          It may have been removed, or the link is wrong.
        </EmptyState>
      </div>
    )

  const d = DOMAINS[c.domain]

  return (
    <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-6">
      <nav aria-label="Breadcrumb" className="mb-6 text-sm text-ink-3">
        <ol className="flex flex-wrap items-center gap-1">
          <li><Link to="/campaigns" className="hover:text-ink">Campaigns</Link></li>
          <li aria-hidden="true"><ChevronRight className="size-3.5" /></li>
          <li><Link to={`/campaigns?domain=${c.domain}`} className="hover:text-ink">{d.short}</Link></li>
        </ol>
      </nav>

      <div className="grid gap-10 lg:grid-cols-[1fr_22rem]">
        <div className="flex min-w-0 flex-col gap-10">
          <header className="flex flex-col gap-6">
            <CampaignVisual domain={c.domain} size="lg" className="aspect-[16/8] rounded-lg" />
            <div>
              <div className="flex flex-wrap items-center gap-3 text-sm text-ink-3">
                <span className="inline-flex items-center gap-1.5"><d.Icon className="size-4" aria-hidden="true" />{d.label}</span>
                <span className="inline-flex items-center gap-1"><MapPin className="size-4" aria-hidden="true" />{c.place.district}, {c.place.province}</span>
                <SampleTag />
              </div>
              <h1 className="mt-3 font-display text-4xl leading-[1.1] font-medium tracking-tight text-ink sm:text-5xl">{c.title}</h1>
              <p className="mt-4 text-lg text-ink-2">{c.summary}</p>
              <div className="mt-5 flex flex-wrap gap-2">
                {c.status === 'completed' && <StatusBadge status="campaign_completed" />}
                {c.audit && <StatusBadge status={c.audit.status} />}
              </div>
            </div>
          </header>

          <Block id="objectives" kicker="Purpose" title="What this campaign will do">
            <ul className="flex flex-col gap-3">
              {c.objectives.map((o) => (
                <li key={o} className="flex gap-3 text-ink-2"><span className="mt-2.5 size-1.5 shrink-0 rotate-45 bg-thread" aria-hidden="true" />{o}</li>
              ))}
            </ul>
          </Block>

          <Block id="money" kicker="Where the money is" title="Money, step by step">
            <dl className="mb-6 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-4">
              {[
                ['Raised', c.money.raised],
                ['Released to destinations', c.money.released],
                ['Locked in contract', c.money.locked],
                ['Goal', c.money.goal],
              ].map(([k, v]) => (
                <div key={k} className="bg-paper-raised p-4">
                  <dt className="text-xs font-medium uppercase tracking-wider text-ink-3">{k}</dt>
                  <dd className="mt-1"><Amount avax={v} size="md" /></dd>
                </div>
              ))}
            </dl>
            <p className="mb-6 text-sm text-ink-2">
              Released means the contract paid the destination. It does not by itself prove the goods or service were delivered. Look for delivery
              records, evidence and the audit below.
            </p>
            <ol className="flex flex-col gap-4">
              {c.milestones.map((m, i) => <Milestone key={m.index} m={m} funded={c.money.funding[i]} />)}
            </ol>
          </Block>

          <Block id="audit" kicker="Independent check" title="Audit">
            {c.audit ? (
              <div className="flex flex-col gap-3 rounded-lg border border-line bg-paper-raised p-5">
                <StatusBadge status={c.audit.status} showSource />
                {c.audit.by && <p className="text-sm text-ink-2">Auditor: <span className="font-medium text-ink">{c.audit.by}</span>{c.audit.completedOn && ` · completed ${c.audit.completedOn}`}</p>}
                {c.audit.report && <p className="text-sm text-ink-2">{c.audit.report}</p>}
                <p className="text-xs text-ink-3">An audit is a human review made off chain. It is separate from blockchain confirmation.</p>
              </div>
            ) : (
              <p className="text-ink-2">No audit yet. Audits happen after a campaign is completed; this one is still running.</p>
            )}
          </Block>

          <Block id="updates" kicker="From the organisation" title="Updates">
            <ol className="flex flex-col gap-4 border-l-2 border-line pl-5">
              {c.updates.map((u) => (
                <li key={u.date + u.text}>
                  <p className="text-xs text-ink-3 tabular-nums">{u.date} · posted by {c.org.name}</p>
                  <p className="mt-1 text-ink-2">{u.text}</p>
                </li>
              ))}
            </ol>
          </Block>

          <Block id="donations" kicker="On chain" title="Latest donations">
            <div className="overflow-x-auto rounded-lg border border-line">
              <table className="w-full min-w-[34rem] text-sm">
                <caption className="sr-only">Latest donations to this campaign (sample)</caption>
                <thead className="bg-paper-sunken text-left text-xs uppercase tracking-wider text-ink-3">
                  <tr><th className="px-4 py-2.5 font-medium">When</th><th className="px-4 py-2.5 font-medium">Donor wallet</th><th className="px-4 py-2.5 text-right font-medium">Amount</th><th className="px-4 py-2.5 font-medium">Transaction</th></tr>
                </thead>
                <tbody className="divide-y divide-line bg-paper-raised">
                  {c.donations.map((dn) => (
                    <tr key={dn.tx}>
                      <td className="px-4 py-3 text-ink-2 tabular-nums">{dn.at}</td>
                      <td className="px-4 py-3"><HashChip kind="address" value={dn.donor} sample /></td>
                      <td className="px-4 py-3 text-right font-medium text-ink tabular-nums">{formatAvax(dn.amount)}</td>
                      <td className="px-4 py-3"><HashChip value={dn.tx} sample /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-xs text-ink-3">Showing the latest {c.donations.length} of {c.donors} donations. Donors appear by wallet address only.</p>
          </Block>
        </div>

        <div className="flex flex-col gap-6 lg:sticky lg:top-24 lg:self-start">
          <DonatePanel campaign={c} />
          <Link to={`/organisations/${c.org.id}`} className="group flex flex-col gap-2 rounded-lg border border-line bg-paper-raised p-5 hover:border-line-strong">
            <span className="text-xs font-medium uppercase tracking-wider text-ink-3">Run by</span>
            <span className="flex items-start gap-2 font-semibold text-ink group-hover:underline">
              {c.org.name}
              {c.org.verification === 'org_verified' && <BadgeCheck className="size-5 shrink-0 text-amanat" aria-label="Verified" />}
            </span>
            <span className="text-sm text-ink-3">{c.org.city}, {c.org.province}</span>
          </Link>
        </div>
      </div>
    </div>
  )
}
