import { useEffect } from 'react'
import { useLocation } from 'react-router'
import { Check, Minus } from 'lucide-react'
import StatusBadge from '../../components/ui/StatusBadge.jsx'
import RefundSplit from '../../components/public/RefundSplit.jsx'
import PatternRule from '../../components/brand/PatternRule.jsx'
import { formatPkr } from '../../lib/format.js'

const TOC = [
  ['lifecycle', 'The journey of a donation'],
  ['freeze', 'Donor objections'],
  ['refunds', 'Refunds'],
  ['suppliers', 'Paying suppliers'],
  ['basics', 'Blockchain, briefly'],
  ['undecided', 'Still being decided'],
]

const STAGES = [
  {
    badges: ['donated', 'locked'],
    title: 'Donation received, and locked',
    body: 'Your donation goes straight into the smart contract. Receiving and locking happen in the same transaction; there is no moment when anyone else holds it.',
    proves: 'Your money reached the contract, and when.',
    not: 'Anything about how it will be used.',
  },
  {
    badges: ['allocated'],
    title: 'Allocated to milestones',
    body: 'When a campaign is created, the organisation fixes each milestone’s amount and the destination wallet that will be paid. Donations are pooled; a milestone is funded once enough has been given.',
    proves: 'The plan: how much goes to whom, fixed in advance.',
    not: 'That the milestone has been paid or the work done.',
  },
  {
    badges: ['proof_submitted'],
    title: 'Evidence submitted',
    body: 'The organisation uploads a receipt, bill or photo for the milestone. The file is stored off chain; its fingerprint (hash) goes on chain, so swapping the file later would be detectable.',
    proves: 'Which file the organisation submitted, and when.',
    not: 'That the file is genuine. Nobody has reviewed it yet.',
  },
  {
    badges: ['objection_open', 'frozen'],
    title: 'Objection window',
    body: 'Donors to that campaign can vote to freeze the milestone if the evidence looks wrong. If enough of them do, nothing is paid.',
    proves: 'Donors had a chance to object, and how they voted.',
    not: 'That the evidence is accurate if nobody objected.',
  },
  {
    badges: ['released'],
    title: 'Released to the destination',
    body: 'The contract pays the shop, hospital, school or supplier directly. In Amanat, “released” and “supplier paid” are the same transaction: the organisation never holds the money in between.',
    proves: 'Exactly who was paid, how much, and when.',
    not: 'That goods were delivered or the money was spent well.',
  },
  {
    badges: ['redeemed'],
    title: 'Delivery confirmed',
    body: 'For ration campaigns, a family shows a one-time code at the shop and the shop enters it, recording a delivery on chain. How codes are issued is still being designed.',
    proves: 'That a valid code was used at that shop.',
    not: 'The quality or quantity handed over.',
  },
  {
    badges: ['evidence_reviewed', 'audit_passed'],
    title: 'Reviewed and audited',
    body: 'A reviewer checks evidence, and an auditor reconciles payments against it. These are human judgements made off chain and shown separately, never implied by a completed campaign.',
    proves: 'That a named person checked the records, with their findings.',
    not: 'Anything the auditor did not examine.',
  },
]

function H2({ id, kicker, children }) {
  return (
    <>
      <p className="font-mono text-xs uppercase tracking-[0.18em] text-thread-text">{kicker}</p>
      <h2 id={id} className="mt-2 scroll-mt-36 font-display text-3xl leading-tight font-medium tracking-tight text-ink sm:text-4xl">{children}</h2>
    </>
  )
}

export default function HowItWorks() {
  const { hash } = useLocation()
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView()
  }, [hash])

  return (
    <div className="mx-auto max-w-7xl px-4 pt-12 sm:px-6">
      <header className="max-w-3xl">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-thread-text">How it works</p>
        <h1 className="mt-3 font-display text-4xl leading-tight font-medium tracking-tight sm:text-5xl">Follow the money, one honest step at a time</h1>
        <p className="mt-4 text-lg text-ink-2">
          Each step below says what it proves and, just as importantly, what it doesn’t. Some steps are recorded by the blockchain; others are
          judgements made by people. We never blur the two.
        </p>
      </header>

      <div className="mt-12 lg:grid lg:grid-cols-[14rem_1fr] lg:gap-14">
        <nav aria-label="On this page" className="hidden lg:block">
          <ul className="sticky top-24 flex flex-col gap-1 text-sm">
            {TOC.map(([id, l]) => <li key={id}><a href={`#${id}`} className="block rounded px-2 py-1 text-ink-2 hover:bg-paper-sunken hover:text-ink">{l}</a></li>)}
          </ul>
        </nav>

        <div className="flex min-w-0 flex-col gap-20">
          <section aria-labelledby="lifecycle" className="scroll-mt-28">
            <H2 id="lifecycle" kicker="Lifecycle">The journey of a donation</H2>
            <ol className="mt-8 flex flex-col">
              {STAGES.map((s, i) => (
                <li key={s.title} className="grid grid-cols-[2.5rem_1fr] gap-x-5 pb-10 last:pb-0">
                  <div className="relative flex justify-center">
                    <span className="z-10 flex size-10 items-center justify-center rounded-[var(--radius-seal)] border-2 border-thread bg-paper font-mono text-sm text-thread-text">{i + 1}</span>
                    {i < STAGES.length - 1 && <span aria-hidden="true" className="absolute top-10 bottom-[-2.5rem] w-[3px] bg-thread opacity-60" />}
                  </div>
                  <div className="flex flex-col gap-3 pt-1.5">
                    <h3 className="font-display text-2xl text-ink">{s.title}</h3>
                    <div className="flex flex-wrap gap-2">{s.badges.map((b) => <StatusBadge key={b} status={b} size="sm" showSource />)}</div>
                    <p className="max-w-prose text-ink-2">{s.body}</p>
                    <dl className="grid max-w-prose gap-2 rounded-md border border-line bg-paper-raised p-4 text-sm sm:grid-cols-2">
                      <div className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-amanat" aria-hidden="true" /><div><dt className="font-semibold text-ink">Proves</dt><dd className="text-ink-2">{s.proves}</dd></div></div>
                      <div className="flex gap-2"><Minus className="mt-0.5 size-4 shrink-0 text-ink-3" aria-hidden="true" /><div><dt className="font-semibold text-ink">Doesn’t prove</dt><dd className="text-ink-2">{s.not}</dd></div></div>
                    </dl>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="freeze" className="scroll-mt-28">
            <H2 id="freeze" kicker="Protection">Donor objections</H2>
            <ul className="mt-6 flex max-w-prose flex-col gap-3 text-ink-2">
              <li>Only people who donated to that campaign can vote, once per wallet, and only while the window is open.</li>
              <li>Votes are weighted by the amount donated, so creating many small wallets doesn’t add influence.</li>
              <li>If freeze votes reach the threshold, the milestone stays locked and nothing is paid.</li>
              <li>A freeze cannot reverse money already sent. That is why Amanat pays only after evidence and an objection window.</li>
            </ul>
            <p className="mt-4 max-w-prose rounded-md border border-dashed border-line-strong p-4 text-sm text-ink-2">
              <strong className="text-ink">Example values:</strong> a 48-hour window and a 30% threshold. The final numbers, and what happens after a
              freeze (new evidence and a new vote, an admin review, or refunds), have not been decided.
            </p>
          </section>

          <section aria-labelledby="refunds" className="scroll-mt-28">
            <H2 id="refunds" kicker="Refunds">What can come back, and what can’t</H2>
            <p className="mt-4 max-w-prose text-ink-2">
              Refunds come from the smart contract, never from the Amanat team’s wallet. Our team never holds donor money, not even to give it back.
            </p>
            <div className="mt-8"><RefundSplit /></div>

            <h3 className="mt-12 font-display text-2xl text-ink">When many people gave</h3>
            <p className="mt-2 max-w-prose text-ink-2">
              Each donor gets back the same share of the locked money as their share of what was donated. If {formatPkr(400)} is still locked:
            </p>
            <div className="mt-5 overflow-x-auto rounded-lg border border-line">
              <table className="w-full min-w-[28rem] text-sm">
                <caption className="sr-only">Illustrative refund shares when {formatPkr(400)} remains locked</caption>
                <thead className="bg-paper-sunken text-left text-xs uppercase tracking-wider text-ink-3">
                  <tr><th className="px-4 py-2.5 font-medium">Donor</th><th className="px-4 py-2.5 text-right font-medium">Share of donations</th><th className="px-4 py-2.5 text-right font-medium">Refund</th></tr>
                </thead>
                <tbody className="divide-y divide-line bg-paper-raised tabular-nums">
                  {[['Donor A', 50], ['Donor B', 30], ['Donor C', 20]].map(([n, p]) => (
                    <tr key={n}><td className="px-4 py-3 text-ink">{n}</td><td className="px-4 py-3 text-right text-ink-2">{p}%</td><td className="px-4 py-3 text-right font-medium text-ink">{formatPkr((400 * p) / 100)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 max-w-prose text-sm text-ink-3">
              Illustration. Refunds would be available when a campaign is frozen or cancelled; exact timing, who can trigger them, and whether donors
              claim them or receive them automatically are still being decided.
            </p>
          </section>

          <section aria-labelledby="suppliers" className="scroll-mt-28">
            <H2 id="suppliers" kicker="Roadmap">Paying suppliers</H2>
            <div className="mt-4"><StatusBadge status="proposed" /></div>
            <p className="mt-4 max-w-prose text-ink-2">
              Suppliers usually won’t deliver first and wait to be paid. These options are under discussion. None is built, and none is shown
              anywhere else on Amanat as working.
            </p>
            <ul className="mt-6 grid gap-4 md:grid-cols-2">
              {[
                ['Guaranteed, visible payment', 'The supplier can see on the blockchain that payment for their order is already locked and reserved for them.'],
                ['Advance plus payment on delivery', 'A small advance when the order is placed and the rest when delivery is confirmed. The split (for example 30/70 or 20/80) is undecided.'],
                ['Pay per confirmed delivery', 'For ration shops: each redeemed family code pays the shop for one pack, within seconds.'],
                ['Supplier security deposit', 'Suppliers lock a deposit to join; if they cheat, it goes to the donor refund pool. A future idea.'],
              ].map(([h, b]) => (
                <li key={h} className="rounded-lg border border-dashed border-line-strong p-5">
                  <h3 className="font-semibold text-ink">{h}</h3>
                  <p className="mt-1 text-sm text-ink-2">{b}</p>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="basics" className="scroll-mt-28">
            <H2 id="basics" kicker="Explainer">Blockchain, briefly</H2>
            <p className="mt-2 text-sm text-ink-3">Educational background. These are general concepts, not features of this website.</p>
            <dl className="mt-6 grid gap-6 md:grid-cols-2">
              {[
                ['A shared ledger', 'A record copied across many computers. Each block stores a fingerprint of the one before, so editing history would be detectable.'],
                ['A transaction', 'Any action that changes the record, such as a donation or a release. It is permanent and has its own reference number (hash).'],
                ['A smart contract', 'A program on the blockchain with its own address. It can hold money and moves it only by its published rules, which can’t be changed after deployment.'],
                ['The limit', 'The blockchain can only follow money while it stays on chain. Once converted to cash it can’t be seen, which is why Amanat pays destinations directly.'],
              ].map(([t, d]) => (
                <div key={t} className="rounded-lg border border-line bg-paper-raised p-5">
                  <dt className="font-display text-xl text-ink">{t}</dt>
                  <dd className="mt-2 text-sm text-ink-2">{d}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section aria-labelledby="undecided" className="scroll-mt-28">
            <H2 id="undecided" kicker="Honesty">Still being decided</H2>
            <ul className="mt-6 flex max-w-prose list-disc flex-col gap-2 pl-5 text-ink-2">
              <li>The objection window length and freeze threshold.</li>
              <li>What happens after a freeze, and the exact refund rules.</li>
              <li>How suppliers are paid (see above).</li>
              <li>How family delivery codes are issued and protected.</li>
              <li>Whether amounts will be in AVAX only or a stablecoin.</li>
            </ul>
            <PatternRule className="mt-12" />
          </section>
        </div>
      </div>
    </div>
  )
}
