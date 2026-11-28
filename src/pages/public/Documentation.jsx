import { Link } from 'react-router'
import { ArrowRight, Blocks, FileCheck2, LockKeyhole, MapPin } from 'lucide-react'
import BackLink from '../../components/ui/BackLink.jsx'
import Button from '../../components/ui/Button.jsx'

const RECORDS = [
  ['Time', 'When the contract emitted the event.'],
  ['Event', 'What happened, such as a donation, proof submission, vote or release.'],
  ['Transaction hash', 'The reference for the transaction that produced the record.'],
  ['Block and log', 'The exact position of the event on the chain.'],
  ['Chain label', 'The network that returned the record. A local test chain is marked as simulated.'],
]

export default function Documentation() {
  return (
    <div className="mx-auto max-w-5xl px-4 pt-12 pb-8 sm:px-6">
      <BackLink to="/">Back to home</BackLink>

      <header className="mt-6 max-w-3xl">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-thread-text">Documentation</p>
        <h1 className="mt-3 font-display text-4xl leading-tight font-medium tracking-tight sm:text-5xl">How Amanat records giving</h1>
        <p className="mt-4 text-lg text-ink-2">
          A short guide to the records behind each donation and what they do, and do not, prove.
        </p>
      </header>

      <section id="blockchain" aria-labelledby="blockchain-h" className="mt-14 scroll-mt-28">
        <h2 id="blockchain-h" className="font-display text-3xl text-ink">How blockchain is used in Amanat</h2>
        <p className="mt-4 max-w-prose text-ink-2">
          Amanat uses a smart contract to hold donations and publish each money movement. The contract follows rules fixed when a campaign is created:
          how much each milestone needs, and which destination is paid. Amanat’s team and the charity cannot take custody of locked funds.
        </p>
        <p className="mt-3 max-w-prose text-ink-2">
          Every action that changes a campaign produces a dated event with a transaction hash. The tracker reads those events so anyone can follow a
          donation from the contract to a milestone destination. The record proves that an action happened; it does not prove that goods were delivered
          or that the work was well done.
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {[
            [LockKeyhole, 'One shared ledger', 'Donations, proofs, votes and releases are recorded in order, with a reference anyone can check.'],
            [Blocks, 'A contract, not a person', 'The contract holds funds and pays only the destinations fixed in the campaign record.'],
            [FileCheck2, 'Evidence is separate', 'An organisation submits a file fingerprint. The record shows what was submitted and when, not that it is genuine.'],
            [MapPin, 'A clear limit', 'Once money leaves the chain, the ledger cannot see what it buys. Amanat pays destinations directly and reports each payment separately.'],
          ].map(([Icon, title, body]) => (
            <div key={title} className="flex gap-4 rounded-lg border border-line bg-paper-raised p-5">
              <Icon className="mt-0.5 size-5 shrink-0 text-amanat" aria-hidden="true" />
              <div>
                <h3 className="font-semibold text-ink">{title}</h3>
                <p className="mt-1 text-sm text-ink-2">{body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section id="records" aria-labelledby="records-h" className="mt-16 scroll-mt-28 border-t border-line pt-12">
        <h2 id="records-h" className="font-display text-3xl text-ink">Reading a transaction record</h2>
        <p className="mt-4 max-w-prose text-ink-2">
          The tracker shows only records returned by the connected API. Stages without a record are labelled “Not recorded yet”; they are never given
          a made-up hash, date or verification status.
        </p>
        <dl className="mt-6 divide-y divide-line rounded-lg border border-line bg-paper-raised">
          {RECORDS.map(([term, detail]) => (
            <div key={term} className="grid gap-1 px-5 py-4 sm:grid-cols-[12rem_1fr] sm:gap-6">
              <dt className="font-medium text-ink">{term}</dt>
              <dd className="text-sm text-ink-2">{detail}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 max-w-prose text-sm text-ink-3">
          The current demo runs on a local test chain. Its transactions are real contract executions with test currency, but they are not public and
          are not available on a block explorer.
        </p>
      </section>

      <section id="refunds" aria-labelledby="refunds-h" className="mt-16 scroll-mt-28 border-t border-line pt-12">
        <h2 id="refunds-h" className="font-display text-3xl text-ink">Refund policy</h2>
        <p className="mt-4 max-w-prose text-ink-2">
          Refunds are paid by the contract from funds that are still locked. Each donor receives the same share of the locked amount as their share of
          the campaign’s donations. Money already released to a fixed destination cannot be recalled by the contract.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button as={Link} to="/donor/refunds" variant="secondary">View refunds</Button>
          <Button as={Link} to="/track" variant="quiet">Track a donation <ArrowRight className="size-4" aria-hidden="true" /></Button>
        </div>
      </section>
    </div>
  )
}
