import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { ArrowRight, FlaskConical, LockKeyhole, Wallet } from 'lucide-react'
import { ROLE_LIST, ROLES } from '../auth/roles.js'
import { useSession } from '../auth/session.jsx'
import { authApi, isAuthEnabled } from '../lib/apiClient.js'
import { Wordmark, MarkArch } from '../components/brand/Logo.jsx'
import BackLink from '../components/ui/BackLink.jsx'
import ThemeToggle from '../components/ui/ThemeToggle.jsx'
import Button from '../components/ui/Button.jsx'
import HashChip from '../components/ui/HashChip.jsx'
import MetaMaskConnect from '../components/wallet/MetaMaskConnect.jsx'
import { useWallet } from '../wallet/context.js'

const authEnabled = isAuthEnabled()

function homeFor(user) {
  const roles = Array.isArray(user?.roles) ? user.roles.map((r) => String(r).toLowerCase()) : []
  if (roles.includes('admin')) return ROLES.admin.home
  if (roles.includes('organisation')) return ROLES.organisation.home
  return ROLES.donor.home
}

function nextTarget(next, home) {
  if (!next || !next.startsWith('/') || next.startsWith('//')) return home
  return next === home || next.startsWith(`${home}/`) ? next : home
}

function AccountForm({ next, onSignedIn }) {
  const [register, setRegister] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [values, setValues] = useState({ email: '', password: '', displayName: '' })

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const payload = register
        ? await authApi.register({ email: values.email, password: values.password, displayName: values.displayName || undefined })
        : await authApi.login({ email: values.email, password: values.password })
      if (!payload?.user) throw new Error('The account response was incomplete.')
      onSignedIn(payload.user, nextTarget(next, homeFor(payload.user)))
    } catch (err) {
      setError(err?.message || 'Sign in failed. Check your details and try again.')
    } finally {
      setBusy(false)
    }
  }

  const field = 'h-11 w-full rounded-[var(--radius-seal)] border border-line-strong bg-paper px-3 text-sm text-ink'

  return (
    <form onSubmit={submit} className="mt-6 flex flex-col gap-4">
      {register && (
        <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
          Name
          <input className={field} value={values.displayName} onChange={(e) => setValues({ ...values, displayName: e.target.value })} autoComplete="name" />
        </label>
      )}
      <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
        Email
        <input className={field} type="email" required value={values.email} onChange={(e) => setValues({ ...values, email: e.target.value })} autoComplete="email" />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
        Password
        <input className={field} type="password" required minLength={8} value={values.password} onChange={(e) => setValues({ ...values, password: e.target.value })} autoComplete={register ? 'new-password' : 'current-password'} />
      </label>
      {error && <p role="alert" className="rounded-[var(--radius-seal)] border border-alert bg-alert-soft px-3 py-2 text-sm text-ink">{error}</p>}
      <Button type="submit" disabled={busy} className="w-full">{busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}</Button>
      <button type="button" onClick={() => { setRegister((v) => !v); setError('') }} className="self-start text-sm font-medium text-amanat hover:underline">
        {register ? 'I already have an account' : 'Create an account'}
      </button>
    </form>
  )
}

export default function Connect() {
  const { role, user, signIn, signInWithUser, signOut } = useSession()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = params.get('next')
  const { address: walletAddress } = useWallet()
  const donorTarget = next?.startsWith('/donor') ? nextTarget(next, ROLES.donor.home) : ROLES.donor.home

  function enter(id) {
    signIn(id)
    navigate(nextTarget(next, ROLES[id].home), { replace: true })
  }

  async function leave() {
    if (user && authEnabled) {
      try { await authApi.logout() } catch { void 0 }
    }
    signOut()
  }

  return (
    <div className="min-h-svh bg-paper text-ink">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <div className="flex items-center gap-4">
          <BackLink to="/">Back to site</BackLink>
          <Link to="/" className="text-amanat" aria-label="Amanat home"><Wordmark Mark={MarkArch} size="sm" accent="var(--thread)" /></Link>
        </div>
        <ThemeToggle />
      </header>

      <main className="mx-auto grid max-w-6xl gap-10 px-4 pt-8 pb-20 sm:px-6 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-thread-text">Account access</p>
          <h1 className="mt-3 font-display text-4xl leading-tight font-medium tracking-tight sm:text-5xl">Sign in to Amanat</h1>
          <p className="mt-4 max-w-md text-lg text-ink-2">
            Open the dashboard for your role, follow donations and act on records that need your attention.
          </p>

          {role && (
            <div className="mt-8 flex flex-wrap items-center gap-3 rounded-lg border border-line bg-paper-raised p-4 text-sm">
              <span className="text-ink-2">Signed in as <strong className="text-ink">{user?.displayName || user?.email || `Demo ${role.label.toLowerCase()}`}</strong>.</span>
              <div className="flex gap-2">
                <Button as={Link} to={role.home} size="sm">Continue</Button>
                <Button size="sm" variant="quiet" onClick={leave}>Sign out</Button>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-6">
          <section aria-labelledby="account-h" className="rounded-lg border border-line bg-paper-raised p-6">
            <div className="flex items-center gap-2">
              <LockKeyhole className="size-5 text-ink-3" aria-hidden="true" />
              <h2 id="account-h" className="font-display text-2xl text-ink">Your account</h2>
            </div>
            {authEnabled ? (
              <AccountForm
                next={next}
                onSignedIn={(signedUser, target) => {
                  signInWithUser(signedUser)
                  navigate(target, { replace: true })
                }}
              />
            ) : (
              <p className="mt-3 max-w-prose text-sm text-ink-2">
                Email sign-in is available when the account API is enabled for this deployment. For this demo, continue with a role below.
              </p>
            )}
          </section>

          <section aria-labelledby="wallet-h" className="rounded-lg border border-line bg-paper-raised p-6">
            <div className="flex items-center gap-2">
              <Wallet className="size-5 text-thread-text" aria-hidden="true" />
              <h2 id="wallet-h" className="font-display text-2xl text-ink">Donor wallet</h2>
            </div>
            <p className="mt-2 max-w-prose text-sm text-ink-2">
              Connect MetaMask to Avalanche Fuji testnet. Amanat adds the network if it is missing and asks MetaMask to switch to it. Fuji AVAX is test currency with no value.
            </p>
            <div className="mt-5 flex flex-col gap-3">
              <MetaMaskConnect
                onConnected={() => {
                  signIn('donor')
                  navigate(donorTarget, { replace: true })
                }}
              />
              {walletAddress && (
                <Button as={Link} to={donorTarget} size="sm">Open donor dashboard <ArrowRight className="size-4" aria-hidden="true" /></Button>
              )}
            </div>
          </section>

          <section aria-labelledby="demo-h" className="rounded-lg border border-line bg-paper-raised p-6">
            <div className="flex items-center gap-2">
              <FlaskConical className="size-5 text-thread-text" aria-hidden="true" />
              <h2 id="demo-h" className="font-display text-2xl text-ink">Demo access</h2>
            </div>
            <p className="mt-2 text-sm text-ink-2">Each role uses a simulated wallet and sample records. Connect MetaMask above to use your own Fuji test wallet as the donor.</p>
            <ul className="mt-6 grid gap-3 sm:grid-cols-2">
              {ROLE_LIST.map((r) => (
                <li key={r.id} className="flex flex-col gap-4 rounded-lg border border-line bg-paper p-5">
                  <div>
                    <h3 className="font-semibold text-ink">{r.label}</h3>
                    <p className="mt-1 text-sm text-ink-2">{r.summary}</p>
                  </div>
                  <div className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-4">
                    <HashChip kind="address" value={r.wallet} sample />
                    <Button size="sm" onClick={() => enter(r.id)}>Open <ArrowRight className="size-4" aria-hidden="true" /></Button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </main>
    </div>
  )
}
