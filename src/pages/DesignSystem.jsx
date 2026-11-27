import { Link } from 'react-router'
import { ArrowRight, Heart } from 'lucide-react'
import { Wordmark, MarkArch } from '../components/brand/Logo.jsx'
import { LOGO_CONCEPTS } from '../components/brand/concepts.js'
import PatternRule from '../components/brand/PatternRule.jsx'
import ThemeToggle from '../components/ui/ThemeToggle.jsx'
import Button from '../components/ui/Button.jsx'
import StatusBadge from '../components/ui/StatusBadge.jsx'
import Amount from '../components/ui/Amount.jsx'
import HashChip from '../components/ui/HashChip.jsx'
import JourneyTimeline from '../components/ui/JourneyTimeline.jsx'
import { SampleBanner, SampleTag } from '../components/ui/Sample.jsx'
import { EmptyState, LoadingState, ErrorState } from '../components/ui/States.jsx'
import { STATUSES, SOURCES } from '../design/status.js'

const SECTIONS = [
  ['logo', 'Logo concepts'],
  ['colour', 'Colour'],
  ['type', 'Typography'],
  ['status', 'Status language'],
  ['money', 'Amounts & hashes'],
  ['buttons', 'Buttons'],
  ['journey', 'The thread'],
  ['states', 'Page states'],
  ['principles', 'Motion & pattern'],
]

const SWATCHES = [
  ['Surfaces', [['paper', '#F5F0E6', '#0F1513'], ['paper-raised', '#FBF8F2', '#161E1B'], ['paper-sunken', '#ECE5D7', '#0A0F0D'], ['line', '#D9D0BE', '#2A3531']]],
  ['Text', [['ink', '#18201D', '#ECE6D8'], ['ink-2', '#4E5651', '#A9B0A8'], ['ink-3', '#646A64', '#868D86']]],
  ['Brand & motion', [['amanat', '#0E5A4C', '#3FA58C'], ['thread', '#B07714', '#E2A93B']]],
  ['Status families', [['seal', '#9C4A2A', '#D47B55'], ['evidence', '#4B5B66', '#9DB0BC'], ['attested', '#4F5F1E', '#A9BD5C'], ['alert', '#B3261E', '#F2867E']]],
]

const TOKEN_ROLE = {
  paper: 'Page background: warm khaddar / deep ink',
  'paper-raised': 'Cards and panels',
  'paper-sunken': 'Inputs, wells, code',
  line: 'Hairlines and dividers',
  ink: 'Primary text',
  'ink-2': 'Secondary text',
  'ink-3': 'Captions and metadata (AA on paper)',
  amanat: 'Brand, primary actions, verified',
  thread: 'Money in motion. Graphics only; text uses thread-text',
  seal: 'Funds locked in the contract',
  evidence: 'Submitted, not yet reviewed',
  attested: 'Reviewed or audited by a person',
  alert: 'Frozen, findings, errors',
}

// Clearly simulated journey used only to demonstrate the component.
const SAMPLE_JOURNEY = [
  { status: 'donated', title: 'You gave 0.50 AVAX to “Flood relief, Dadu (sample)”', at: '28 Nov, 10:02', hash: '0x7a3f9c2e1b4d8a6f0e5c3b2a1d9e8f7c6b5a4d3e2f1a0b9c8d7e6f5a4b3c2d1e', sample: true, done: true,
    detail: 'The donation went straight into the smart contract. It is locked from this moment.' },
  { status: 'allocated', title: 'Allocated to Milestone 1: ration packs', detail: '0.20 AVAX of your gift is set aside for Al-Noor Ration Store (sample destination).', done: true },
  { status: 'proof_submitted', title: 'Organisation uploaded a purchase receipt', at: '28 Nov, 14:40', detail: 'Its fingerprint is stored on chain. No one has reviewed the receipt yet.', hash: '0x4c1e8b7a6f5d4c3b2a1908f7e6d5c4b3a2918f7e6d5c4b3a2918f7e6d5c4b3a2', sample: true, done: true },
  { status: 'objection_open', title: 'Objection window: 48 hours (example value)', detail: 'Donors can vote to freeze if the receipt looks wrong.', done: true },
  { status: 'released', title: 'Released to Al-Noor Ration Store', detail: 'Paid directly by the contract. This is not yet proof that rations reached families.', done: false },
  { status: 'redeemed', title: 'Family codes redeemed at the shop', detail: 'Each valid code records one delivery.', done: false },
  { status: 'audit_pending', title: 'Independent audit', detail: 'A separate, human step. Blockchain confirmation is not an audit.', done: false },
]

function Section({ id, title, kicker, children }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-24 py-14">
      {kicker && <p className="mb-2 font-mono text-xs uppercase tracking-[0.18em] text-thread-text">{kicker}</p>}
      <h2 id={`${id}-h`} className="font-display text-3xl font-medium tracking-tight text-ink sm:text-4xl">{title}</h2>
      <div className="mt-8">{children}</div>
    </section>
  )
}

function LogoConcept({ concept, index }) {
  const { Mark, name, urdu, idea } = concept
  return (
    <article className={`flex flex-col overflow-hidden rounded-lg border bg-paper-raised ${concept.id === "arch" ? "border-amanat ring-1 ring-amanat" : "border-line opacity-80"}`}>
      <header className="flex items-baseline justify-between gap-3 border-b border-line px-5 py-4">
        <h3 className="font-display text-xl text-ink">
          <span className="mr-2 font-mono text-sm text-ink-3">{String.fromCharCode(65 + index)}</span>
          {name}
        </h3>
        <span className="flex items-center gap-3">{concept.id === "arch" && <span className="rounded-sm bg-amanat px-1.5 py-0.5 text-xs font-semibold text-on-amanat">Chosen</span>}<span lang="ur" dir="rtl" className="font-urdu text-ink-3">{urdu}</span></span>
      </header>

      {/* Full colour on light & dark, then monochrome reversed */}
      <div className="grid grid-cols-3">
        <div className="flex aspect-square items-center justify-center bg-[#F5F0E6] text-[#0E5A4C]" title="Full colour, light">
          <Mark className="size-16" accent="#B07714" />
        </div>
        <div className="flex aspect-square items-center justify-center bg-[#0F1513] text-[#3FA58C]" title="Full colour, dark">
          <Mark className="size-16" accent="#E2A93B" />
        </div>
        <div className="flex aspect-square items-center justify-center bg-[#18201D] text-[#F5F0E6]" title="Monochrome, reversed">
          <Mark className="size-16" />
        </div>
      </div>

      <div className="flex flex-col gap-5 border-t border-line p-5">
        <p className="text-sm text-ink-2">{idea}</p>
        <div className="flex items-end gap-4 text-amanat" aria-label="Small sizes">
          {[16, 24, 32, 48].map((px) => (
            <span key={px} className="flex flex-col items-center gap-1">
              <Mark style={{ width: px, height: px }} accent="var(--thread)" />
              <span className="font-mono text-[0.625rem] text-ink-3">{px}</span>
            </span>
          ))}
        </div>
        <div className="flex flex-col gap-4 text-ink">
          <Wordmark Mark={Mark} accent="var(--thread)" size="sm" />
          <div className="flex justify-center rounded-md bg-paper-sunken py-5">
            <Wordmark Mark={Mark} layout="stacked" size="md" accent="var(--thread)" />
          </div>
        </div>
      </div>
    </article>
  )
}

export default function DesignSystem() {
  return (
    <div className="min-h-svh bg-paper text-ink">
      <header className="sticky top-0 z-30 border-b border-line bg-paper/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link to="/" className="text-amanat" aria-label="Amanat home">
            <Wordmark Mark={MarkArch} size="sm" accent="var(--thread)" />
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        {/* Intro */}
        <div className="pt-14 pb-6">
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-thread-text">Stage 2 · Design foundation</p>
          <h1 className="mt-3 max-w-3xl font-display text-4xl leading-[1.08] font-medium tracking-tight sm:text-6xl">
            The Seal and the Thread
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-ink-2">
            An <em>amanat</em> is something placed in safekeeping and handed on intact. Amanat’s identity has two halves:
            the <strong className="font-semibold text-seal">seal</strong>, for protection and locked funds, and the{' '}
            <strong className="font-semibold text-thread-text">thread</strong>, for money you can follow from donor to destination.
          </p>
        </div>

        <PatternRule />

        <div className="lg:grid lg:grid-cols-[12rem_1fr] lg:gap-12">
          <nav aria-label="Design system sections" className="hidden lg:block">
            <ul className="sticky top-24 flex flex-col gap-1 py-14 text-sm">
              {SECTIONS.map(([id, label]) => (
                <li key={id}>
                  <a href={`#${id}`} className="block rounded px-2 py-1 text-ink-2 hover:bg-paper-sunken hover:text-ink">{label}</a>
                </li>
              ))}
            </ul>
          </nav>

          <main className="min-w-0 divide-y divide-line">
            <Section id="logo" kicker="Final: C" title="Logo: The Alif Arch">
              <p className="mb-8 max-w-2xl text-ink-2">
                Each mark is one shape drawn in <code className="font-mono text-sm">currentColor</code>, so the same file works in full colour,
                monochrome, light and dark. The Urdu <span lang="ur" className="font-urdu-display">امانت</span> is live text set in Gulzar (Nastaliq),
                shaped right to left by the browser, never a hand-drawn approximation. Concept C was chosen as Amanat’s mark; A and B are kept here for the record.
              </p>
              <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                {LOGO_CONCEPTS.map((c, i) => <LogoConcept key={c.id} concept={c} index={i} />)}
              </div>
            </Section>

            <Section id="colour" kicker="Tokens" title="Colour">
              <p className="mb-8 max-w-2xl text-ink-2">
                Warm paper and deep ink instead of white and black; malachite instead of “charity green” or crypto purple. Every text colour meets
                WCAG AA on its background in both themes. Turmeric <em>thread</em> is reserved for money in motion.
              </p>
              <div className="flex flex-col gap-10">
                {SWATCHES.map(([group, items]) => (
                  <div key={group}>
                    <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-ink-3">{group}</h3>
                    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                      {items.map(([token, light, dark]) => (
                        <li key={token} className="overflow-hidden rounded-md border border-line bg-paper-raised">
                          <div className="h-16 border-b border-line" style={{ background: `var(--${token})` }} />
                          <div className="flex flex-col gap-1 p-3">
                            <code className="font-mono text-sm text-ink">--{token}</code>
                            <span className="text-xs text-ink-2">{TOKEN_ROLE[token]}</span>
                            <span className="font-mono text-[0.6875rem] text-ink-3">L {light} · D {dark}</span>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </Section>

            <Section id="type" kicker="Bilingual" title="Typography">
              <div className="grid gap-10 xl:grid-cols-[1fr_20rem]">
                <div className="flex flex-col gap-6">
                  <div>
                    <p className="mb-1 font-mono text-xs text-ink-3">Display · Newsreader · 56/60</p>
                    <p className="font-display text-5xl leading-[1.07] font-medium tracking-tight sm:text-[3.5rem]">Every rupee, followed home.</p>
                  </div>
                  <div>
                    <p className="mb-1 font-mono text-xs text-ink-3">Heading · Newsreader · 32</p>
                    <p className="font-display text-[2rem] leading-tight">Flood relief in Dadu</p>
                  </div>
                  <div>
                    <p className="mb-1 font-mono text-xs text-ink-3">Body · Hanken Grotesk · 17/26</p>
                    <p className="max-w-prose text-[1.0625rem] leading-relaxed text-ink-2">
                      Your donation is held by a smart contract, not by us and not by the charity. It is paid out step by step, directly to the
                      shop or hospital doing the work, and only after the charity shows proof.
                    </p>
                  </div>
                  <div>
                    <p className="mb-1 font-mono text-xs text-ink-3">Label · Hanken Grotesk 600 · 14</p>
                    <p className="text-sm font-semibold">Milestone 2 of 3 · Transport to families</p>
                  </div>
                  <div>
                    <p className="mb-1 font-mono text-xs text-ink-3">Data · IBM Plex Mono · 13</p>
                    <p className="font-mono text-[0.8125rem] text-ink-2">0x7a3f…2d1e · block 38,201,447</p>
                  </div>
                </div>
                <div className="flex flex-col gap-6 rounded-lg border border-line bg-paper-raised p-6">
                  <div>
                    <p className="mb-1 font-mono text-xs text-ink-3">Urdu display · Gulzar</p>
                    <p lang="ur" dir="rtl" className="font-urdu-display text-6xl text-amanat" style={{ lineHeight: 1.7 }}>امانت</p>
                  </div>
                  <div>
                    <p className="mb-1 font-mono text-xs text-ink-3">Urdu text · Noto Nastaliq Urdu</p>
                    <p lang="ur" dir="rtl" className="text-lg text-ink-2">
                      آپ کا عطیہ محفوظ ہے، اور ہر قدم سب کے سامنے ہے۔
                    </p>
                    <p className="mt-1 text-xs text-ink-3">“Your donation is safe, and every step is in front of everyone.” Please have a native speaker confirm the wording.</p>
                  </div>
                </div>
              </div>
            </Section>

            <Section id="status" kicker="Never interchangeable" title="Status language">
              <p className="mb-8 max-w-2xl text-ink-2">
                A badge’s <strong className="text-ink">shape</strong> tells you where the truth comes from, so meaning never depends on colour alone.
                Solid means the contract recorded it. Dashed means someone submitted it and nobody has checked it. A double outline means a person
                reviewed it.
              </p>
              <div className="flex flex-col gap-8">
                {Object.entries(SOURCES).map(([key, src]) => {
                  const list = Object.entries(STATUSES).filter(([, s]) => s.source === key)
                  return (
                    <div key={key} className="grid gap-3 md:grid-cols-[14rem_1fr]">
                      <div>
                        <h3 className="font-semibold text-ink">{src.label}</h3>
                        <p className="text-sm text-ink-3">{src.explain}</p>
                      </div>
                      <ul className="flex flex-col gap-3">
                        {list.map(([id, s]) => (
                          <li key={id} className="flex flex-col gap-1 sm:flex-row sm:items-start sm:gap-4">
                            <span className="sm:w-64 sm:shrink-0"><StatusBadge status={id} /></span>
                            <span className="text-sm text-ink-2">{s.plain}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )
                })}
              </div>
            </Section>

            <Section id="money" kicker="Honest numbers" title="Amounts & hashes">
              <div className="grid gap-6 md:grid-cols-2">
                <div className="flex flex-col gap-5 rounded-lg border border-line bg-paper-raised p-6">
                  <h3 className="text-sm font-semibold uppercase tracking-wider text-ink-3">Amounts</h3>
                  <Amount avax={12.5} size="xl" />
                  <Amount avax={0.5} size="md" />
                  <p className="text-sm text-ink-2">
                    AVAX comes first because that is what the contract holds. Rupees are an approximation at a labelled sample rate until a price feed
                    exists. <SampleTag />
                  </p>
                </div>
                <div className="flex flex-col gap-5 rounded-lg border border-line bg-paper-raised p-6">
                  <h3 className="text-sm font-semibold uppercase tracking-wider text-ink-3">Hashes & addresses</h3>
                  <HashChip label="Transaction" value="0x7a3f9c2e1b4d8a6f0e5c3b2a1d9e8f7c6b5a4d3e2f1a0b9c8d7e6f5a4b3c2d1e" sample />
                  <HashChip label="Destination" kind="address" value="0x5B38Da6a701c568545dCfcB03FcB875f56beddC4" sample />
                  <p className="text-sm text-ink-2">
                    Simulated values never link to Snowtrace. Once the contract is deployed on Fuji, real hashes gain a “View on Snowtrace” link and lose
                    the tag.
                  </p>
                </div>
              </div>
            </Section>

            <Section id="buttons" kicker="Actions" title="Buttons">
              <div className="flex flex-wrap items-center gap-3">
                <Button><Heart className="size-4" aria-hidden="true" /> Donate</Button>
                <Button variant="secondary">Track a donation <ArrowRight className="size-4" aria-hidden="true" /></Button>
                <Button variant="quiet">How refunds work</Button>
                <Button variant="danger">Vote to freeze</Button>
                <Button disabled>Release milestone</Button>
                <Button size="sm" variant="secondary">Small</Button>
                <Button size="lg">Large</Button>
              </div>
            </Section>

            <Section id="journey" kicker="Signature component" title="The thread: one donation’s journey">
              <div className="overflow-hidden rounded-lg border border-line bg-paper-raised">
                <SampleBanner>This journey is simulated to demonstrate the component. No real donation, organisation or shop is shown.</SampleBanner>
                <div className="p-6 sm:p-8">
                  <JourneyTimeline steps={SAMPLE_JOURNEY} />
                </div>
              </div>
              <p className="mt-4 max-w-2xl text-sm text-ink-2">
                Steps that happened draw a solid thread. Steps that haven’t happened stay dashed and say “Not yet”. Released, delivered and audited are
                three separate steps, so a payment is never presented as proof of delivery, and delivery is never presented as an audit.
              </p>
            </Section>

            <Section id="states" kicker="Every screen has them" title="Page states">
              <div className="grid gap-6 lg:grid-cols-3">
                <EmptyState title="No donations yet" action={<Button size="sm">Browse campaigns</Button>}>
                  When you give, each donation appears here with its full journey.
                </EmptyState>
                <div className="rounded-lg border border-line p-6"><LoadingState /></div>
                <ErrorState title="Couldn’t reach the Fuji network" onRetry={() => {}}>
                  Your donation is safe; this only affects what we can display. Check your connection and try again.
                </ErrorState>
              </div>
            </Section>

            <Section id="principles" kicker="Restraint" title="Motion & pattern">
              <div className="grid gap-6 md:grid-cols-2">
                <div className="rounded-lg border border-line bg-paper-raised p-6">
                  <h3 className="font-semibold text-ink">Motion has two verbs</h3>
                  <ul className="mt-3 flex list-disc flex-col gap-2 pl-5 text-sm text-ink-2">
                    <li><strong className="text-ink">The thread draws</strong> along a path when money moves.</li>
                    <li><strong className="text-ink">The seal stamps</strong> once when the contract confirms something.</li>
                    <li>Everything else is still. With reduced motion turned on, every animation becomes its final state.</li>
                  </ul>
                </div>
                <div className="rounded-lg border border-line bg-paper-raised p-6">
                  <h3 className="font-semibold text-ink">Pattern is a border, never wallpaper</h3>
                  <p className="mt-3 text-sm text-ink-2">
                    The khatam star and ajrak-style repeat appear only as section rules and as the backbone of chain visualisations.
                  </p>
                  <PatternRule className="mt-5" />
                </div>
              </div>
            </Section>
          </main>
        </div>
      </div>

      <footer className="mt-10 border-t border-line">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-8 text-sm text-ink-3 sm:px-6">
          <span>Amanat design foundation · Stage 2</span>
          <span lang="ur" className="font-urdu">امانت</span>
        </div>
      </footer>
    </div>
  )
}
