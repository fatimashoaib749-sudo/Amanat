import { Link, useNavigate, useSearchParams } from 'react-router'
import { Wallet, ArrowRight, Check, Minus, FlaskConical } from 'lucide-react'
import { ROLE_LIST, ROLES } from '../auth/roles.js'
import { useSession } from '../auth/session.jsx'
import { Wordmark, MarkArch } from '../components/brand/Logo.jsx'
import PatternRule from '../components/brand/PatternRule.jsx'
import ThemeToggle from '../components/ui/ThemeToggle.jsx'
import Button from '../components/ui/Button.jsx'
import HashChip from '../components/ui/HashChip.jsx'

export default function Connect() {
  const { role, signIn, signOut } = useSession()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = params.get('next')

  function enter(id) {
    signIn(id)
    const target = next && next.startsWith(ROLES[id].home) ? next : ROLES[id].home
    navigate(target, { replace: true })
  }

  return (
    <div className="min-h-svh bg-paper text-ink">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
        <Link to="/" className="text-amanat" aria-label="Amanat home"><Wordmark Mark={MarkArch} size="sm" accent="var(--thread)" /></Link>
        <ThemeToggle />
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-8 pb-20 sm:px-6">
        <h1 className="font-display text-4xl leading-tight font-medium tracking-tight sm:text-5xl">Sign in to Amanat</h1>
        <p className="mt-3 max-w-2xl text-lg text-ink-2">On Amanat, your wallet is your identity. What you can do depends on the role linked to it.</p>

        <section aria-labelledby="wallet-h" className="mt-10 flex flex-col gap-4 rounded-lg border border-line bg-paper-raised p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-4">
            <Wallet className="mt-1 size-6 shrink-0 text-ink-3" aria-hidden="true" />
            <div>
              <h2 id="wallet-h" className="font-semibold text-ink">Connect a wallet</h2>
              <p className="text-sm text-ink-2">Core or MetaMask on Avalanche Fuji. Available once the smart contract is deployed.</p>
            </div>
          </div>
          <Button disabled variant="secondary">Connect wallet (not available yet)</Button>
        </section>

        <PatternRule className="my-12" />

        <section aria-labelledby="demo-h">
          <div className="flex flex-wrap items-center gap-3">
            <FlaskConical className="size-5 text-thread-text" aria-hidden="true" />
            <h2 id="demo-h" className="font-display text-2xl text-ink">Explore with a demo role</h2>
          </div>
          <p className="mt-2 max-w-2xl text-ink-2">
            Each demo role uses a simulated wallet and sample data. No real wallet is connected and actions don’t send transactions.
          </p>

          {role && (
            <div className="mt-6 flex flex-wrap items-center gap-3 rounded-md border border-dashed border-line-strong bg-paper-sunken p-4 text-sm">
              <span>You’re exploring as <strong>{role.label}</strong>.</span>
              <Button as={Link} to={role.home} size="sm">Continue <ArrowRight className="size-4" aria-hidden="true" /></Button>
              <Button size="sm" variant="quiet" onClick={signOut}>Sign out</Button>
            </div>
          )}

          <ul className="mt-8 grid gap-5 md:grid-cols-2">
            {ROLE_LIST.map((r) => (
              <li key={r.id} className="flex flex-col gap-4 rounded-lg border border-line bg-paper-raised p-6">
                <div>
                  <h3 className="font-display text-2xl text-ink">{r.label}</h3>
                  <p className="mt-1 text-sm text-ink-2">{r.summary}</p>
                </div>
                <div className="grid gap-4 text-sm sm:grid-cols-2">
                  <ul className="flex flex-col gap-1.5" aria-label={`${r.label} can`}>
                    {r.can.map((c) => <li key={c} className="flex gap-2 text-ink-2"><Check className="mt-0.5 size-4 shrink-0 text-amanat" aria-hidden="true" />{c}</li>)}
                  </ul>
                  <ul className="flex flex-col gap-1.5" aria-label={`${r.label} cannot`}>
                    {r.cannot.map((c) => <li key={c} className="flex gap-2 text-ink-3"><Minus className="mt-0.5 size-4 shrink-0" aria-hidden="true" />{c}</li>)}
                  </ul>
                </div>
                <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                  <HashChip kind="address" value={r.wallet} sample />
                  <Button onClick={() => enter(r.id)}>Explore as {r.label.toLowerCase()} <ArrowRight className="size-4" aria-hidden="true" /></Button>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-sm text-ink-3">
            Organisations’ suppliers and shops (destinations) will get their own interface later; it isn’t part of this demo.
          </p>
        </section>
      </main>
    </div>
  )
}
