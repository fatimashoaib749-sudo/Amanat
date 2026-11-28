import { useEffect } from 'react'
import { Link, useLocation } from 'react-router'
import StatusBadge from '../../components/ui/StatusBadge.jsx'
import RefundSplit from '../../components/public/RefundSplit.jsx'

const TOC = [
  ['lifecycle', 'The journey of a donation'],
  ['protection', 'Donor protection'],
  ['refunds', 'Refunds'],
]

const STAGES = [
  {
    badges: ['donated', 'locked'],
    title: 'Donation locked',
    body: 'Your donation reaches the contract and is locked in the same transaction. No person holds it.',
  },
  {
    badges: ['allocated'],
    title: 'Milestones fixed',
    body: 'Each milestone’s amount and destination are set when the campaign is created. Donations are pooled until a milestone is funded.',
  },
  {
    badges: ['proof_submitted'],
    title: 'Evidence submitted',
    body: 'The organisation uploads a receipt or photo for the milestone before payment is released.',
  },
  {
    badges: ['objection_open', 'frozen'],
    title: 'Objection window',
    body: 'Donors to the campaign can object while the window is open. If the threshold is reached, the milestone stays locked.',
  },
  {
    badges: ['released'],
    title: 'Paid to the destination',
    body: 'The contract pays the shop, hospital or school directly. The charity never holds the money in between.',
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
        <h1 className="mt-3 font-display text-4xl leading-tight font-medium tracking-tight sm:text-5xl">Follow the money, one step at a time</h1>
        <p className="mt-4 text-lg text-ink-2">
          Amanat locks donations in a smart contract, pays milestones only after evidence and an objection window, and sends funds straight to the
          destination. <Link to="/documentation#blockchain" className="font-medium text-amanat underline underline-offset-2">How blockchain is used in Amanat</Link>
        </p>
      </header>

      <div className="mt-12 lg:grid lg:grid-cols-[14rem_1fr] lg:gap-14">
        <nav aria-label="On this page" className="hidden lg:block">
          <ul className="sticky top-24 flex flex-col gap-1 text-sm">
            {TOC.map(([id, l]) => <li key={id}><a href={`#${id}`} className="block rounded px-2 py-1 text-ink-2 hover:bg-paper-sunken hover:text-ink">{l}</a></li>)}
          </ul>
        </nav>

        <div className="flex min-w-0 flex-col gap-16">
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
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="protection" className="scroll-mt-28">
            <H2 id="protection" kicker="Protection">Donor protection</H2>
            <p className="mt-4 max-w-prose text-ink-2">
              Donors to a campaign can object to evidence while the window is open. Votes are weighted by how much each donor gave, and a frozen
              milestone is not paid.
            </p>
          </section>

          <section aria-labelledby="refunds" className="scroll-mt-28">
            <H2 id="refunds" kicker="Refunds">Refunds</H2>
            <p className="mt-4 max-w-prose text-ink-2">
              Only funds still locked in the contract can be refunded; funds already paid to a destination cannot be recalled.{' '}
              <Link to="/documentation#refunds" className="font-medium text-amanat underline underline-offset-2">Refund policy</Link>
            </p>
            <div className="mt-6 max-w-prose"><RefundSplit /></div>
          </section>
        </div>
      </div>
    </div>
  )
}
