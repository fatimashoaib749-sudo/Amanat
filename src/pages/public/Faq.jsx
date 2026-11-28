import { ChevronDown } from 'lucide-react'
import { Link } from 'react-router'
import { FAQ } from '../../content/faq.js'

export default function Faq() {
  return (
    <div className="mx-auto max-w-4xl px-4 pt-12 sm:px-6">
      <p className="font-mono text-xs uppercase tracking-[0.18em] text-thread-text">FAQ</p>
      <h1 className="mt-3 font-display text-4xl leading-tight font-medium tracking-tight sm:text-5xl">Questions, answered plainly</h1>
      <p className="mt-4 max-w-prose text-lg text-ink-2">Short answers about giving, milestones, refunds and the sample data on this site.</p>
      <div className="mt-10 divide-y divide-line border-y border-line">
        {FAQ.map((q) => (
          <details key={q.q} className="group py-5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-medium text-ink">
              {q.q}
              <ChevronDown className="size-5 shrink-0 text-ink-3 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <p className="mt-3 max-w-prose text-ink-2">{q.a}</p>
          </details>
        ))}
      </div>
      <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium text-amanat">
        <Link to="/documentation#blockchain" className="underline underline-offset-2">How blockchain is used in Amanat</Link>
        <Link to="/track" className="underline underline-offset-2">Track a donation</Link>
      </div>
    </div>
  )
}
