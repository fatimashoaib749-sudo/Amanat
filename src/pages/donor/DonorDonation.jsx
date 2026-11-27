import { Link, useParams } from 'react-router'
import { Printer } from 'lucide-react'
import useAsync from '../../lib/useAsync.js'
import { getDonorDonation } from '../../services/portal.js'
import { formatAvax, formatPkr, avaxToPkr } from '../../lib/format.js'
import { PageHeader, StatGrid, Panel } from '../../components/app/Portal.jsx'
import JourneyTimeline from '../../components/ui/JourneyTimeline.jsx'
import HashChip from '../../components/ui/HashChip.jsx'
import Button from '../../components/ui/Button.jsx'
import { SampleTag } from '../../components/ui/Sample.jsx'
import { MarkArch } from '../../components/brand/Logo.jsx'
import { LoadingState, ErrorState, EmptyState } from '../../components/ui/States.jsx'

export default function DonorDonation() {
  const { id } = useParams()
  const { data: d, loading, error, retry } = useAsync(() => getDonorDonation(id), [id])

  if (loading) return <LoadingState rows={5} />
  if (error) return <ErrorState onRetry={retry}>This donation could not be loaded.</ErrorState>
  if (!d) return <EmptyState level={1} title="Donation not found" action={<Button as={Link} to="/donor/donations" size="sm">My donations</Button>} />

  const c = d.campaign
  return (
    <>
      <PageHeader back={['/donor/donations', 'My donations']} kicker={`Donation ${d.id}`} title={c.title}>
        Given on {d.at} to {c.org.name}. <Link to={`/campaigns/${c.id}`} className="font-medium text-amanat underline underline-offset-2">Campaign page</Link>
      </PageHeader>

      <StatGrid
        cols={3}
        items={[
          ['You gave', formatAvax(d.amount)],
          ['Your share released', formatAvax(d.releasedShare, 3), 'Paid to destinations'],
          ['Your share locked', formatAvax(d.lockedShare, 3), 'Still in the contract'],
        ]}
      />

      <div className="mt-8 grid gap-8 xl:grid-cols-[1fr_20rem]">
        <Panel title="Journey of this donation">
          <p className="mb-6 text-sm text-ink-2">
            Donations to a campaign are pooled. Your {formatAvax(d.amount)} is {(d.share * 100).toFixed(1)}% of everything given, so it moves with the
            campaign’s milestones in that proportion.
          </p>
          <JourneyTimeline steps={d.journey} />
        </Panel>

        <section aria-labelledby="receipt-h" className="flex flex-col gap-4 self-start rounded-lg border border-line bg-paper-raised p-5 print:border-0">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id="receipt-h" className="font-semibold text-ink">Donation receipt</h2>
              <p className="text-xs text-ink-3">A record of your transaction, not a tax receipt.</p>
            </div>
            <MarkArch className="size-8 text-amanat" accent="var(--thread)" />
          </div>
          <dl className="flex flex-col gap-3 text-sm">
            <div><dt className="text-ink-3">Amount</dt><dd className="font-display text-xl text-ink">{formatAvax(d.amount)}</dd><dd className="text-xs text-ink-3">≈ {formatPkr(avaxToPkr(d.amount))} at a sample rate</dd></div>
            <div><dt className="text-ink-3">Campaign</dt><dd className="text-ink">{c.title}</dd></div>
            <div><dt className="text-ink-3">Organisation</dt><dd className="text-ink">{c.org.name}</dd></div>
            <div><dt className="text-ink-3">Date</dt><dd className="text-ink tabular-nums">{d.at}</dd></div>
            <div><dt className="mb-1 text-ink-3">Transaction</dt><dd><HashChip value={d.tx} sample /></dd></div>
            <div><dt className="mb-1 text-ink-3">Received by</dt><dd className="text-ink-2">The Amanat smart contract (not a person’s wallet)</dd></div>
          </dl>
          <div className="flex items-center justify-between gap-2 border-t border-line pt-4 print:hidden">
            <SampleTag />
            <Button size="sm" variant="secondary" onClick={() => window.print()}><Printer className="size-4" aria-hidden="true" /> Print</Button>
          </div>
        </section>
      </div>
    </>
  )
}
