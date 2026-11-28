import { Suspense, useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, ScrollRestoration, useLocation, useNavigate } from 'react-router'
import { Menu, X, LogOut, ArrowUpRight } from 'lucide-react'
import { useSession } from '../auth/session.jsx'
import { authApi, isAuthEnabled } from '../lib/apiClient.js'
import { Wordmark, MarkArch } from '../components/brand/Logo.jsx'
import ThemeToggle from '../components/ui/ThemeToggle.jsx'
import CurrencyToggle from '../components/ui/CurrencyToggle.jsx'
import HashChip from '../components/ui/HashChip.jsx'
import BackLink from '../components/ui/BackLink.jsx'
import { SampleBanner } from '../components/ui/Sample.jsx'
import { LoadingState } from '../components/ui/States.jsx'
import MetaMaskConnect from '../components/wallet/MetaMaskConnect.jsx'
import { useWallet } from '../wallet/context.js'
import { getDemoAccounts, isDemoEnabled } from '../services/demoApi.js'
import { DEMO_ACCOUNT_EVENT, demoAccountsForRole, demoAccountLabel, getDemoAccountId, setDemoAccountId } from '../services/demoAccount.js'

export default function PortalLayout() {
  const { role, user, signOut } = useSession()
  const { address: connectedWallet } = useWallet()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const menuButton = useRef(null)
  const live = isDemoEnabled()
  const [demoPersona, setDemoPersona] = useState(null)

  useEffect(() => {
    if (!live) return undefined
    let active = true
    const load = async () => {
      try {
        const id = getDemoAccountId(role?.id)
        const { data } = await getDemoAccounts()
        if (active) setDemoPersona(data.find((p) => p.id === id) ?? null)
      } catch {
        if (active) setDemoPersona(null)
      }
    }
    load()
    window.addEventListener(DEMO_ACCOUNT_EVENT, load)
    return () => {
      active = false
      window.removeEventListener(DEMO_ACCOUNT_EVENT, load)
    }
  }, [live, role?.id])

  useEffect(() => {
    if (!open) return
    const onKey = (event) => {
      if (event.key === 'Escape') {
        setOpen(false)
        menuButton.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const [menuPath, setMenuPath] = useState(pathname)
  if (menuPath !== pathname) {
    setMenuPath(pathname)
    setOpen(false)
  }

  const nav = (
    <nav aria-label={`${role.label} portal`} className="flex flex-col gap-0.5">
      {role.nav.map(([to, label, Icon]) => (
        <NavLink
          key={to}
          to={to}
          end={to === role.home}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-[var(--radius-seal)] px-3 py-2 text-[0.9375rem] transition-colors ${
              isActive ? 'bg-paper-raised font-semibold text-ink shadow-1' : 'text-ink-2 hover:bg-paper-raised/60 hover:text-ink'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <Icon className={`size-[18px] ${isActive ? 'text-amanat' : 'text-ink-3'}`} aria-hidden="true" />
              {label}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  )

  async function leave() {
    if (user && isAuthEnabled()) {
      try { await authApi.logout() } catch { void 0 }
    }
    signOut()
    navigate('/connect')
  }

  const wallet = live ? demoPersona?.address ?? role.wallet : user?.wallets?.[0]?.address ?? role.wallet
  const signedInAs = user?.displayName || user?.email || (live && demoPersona ? demoPersona.label : `Demo ${role.label.toLowerCase()}`)
  const footer = (
    <div className="flex flex-col gap-3 border-t border-line pt-4">
      <div className="flex flex-col gap-1.5">
        <span className="text-xs text-ink-3">Signed in as</span>
        <span className="font-semibold text-ink">{signedInAs}</span>
        <span className="text-xs text-ink-3">Record wallet</span>
        <HashChip kind="address" value={wallet} sample={!user} />
        {connectedWallet && <span className="text-xs text-ink-3">{role.id === 'donor' ? 'Connected donor wallet' : 'Connected wallet'}</span>}
        <MetaMaskConnect className={connectedWallet ? '' : 'mt-1'} />
        {live && demoAccountsForRole(role.id).length > 0 && (
          <label className="flex flex-col gap-1 text-xs text-ink-3" htmlFor={`demo-account-${role.id}`}>
            Demo account
            <select
              id={`demo-account-${role.id}`}
              value={demoPersona?.id ?? getDemoAccountId(role.id)}
              onChange={(e) => setDemoAccountId(role.id, e.target.value)}
              className="h-9 rounded-[var(--radius-seal)] border border-line-strong bg-paper px-2 text-sm text-ink"
            >
              {demoAccountsForRole(role.id).map((persona) => (
                <option key={persona} value={persona}>{demoAccountLabel(persona)}</option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <ThemeToggle />
        <CurrencyToggle />
      </div>
      <div className="flex flex-col gap-1 text-sm">
        <Link to="/" className="inline-flex items-center gap-1.5 text-ink-2 hover:text-ink">Public site <ArrowUpRight className="size-3.5" aria-hidden="true" /></Link>
        <button type="button" onClick={leave} className="inline-flex items-center gap-1.5 text-left text-ink-2 hover:text-ink">
          <LogOut className="size-3.5" aria-hidden="true" /> Sign out
        </button>
      </div>
    </div>
  )

  return (
    <div className="min-h-svh bg-paper text-ink lg:grid lg:grid-cols-[16rem_1fr]">
      <ScrollRestoration />
      <a href="#portal-main" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-paper-raised focus:px-3 focus:py-2">Skip to content</a>

      <aside className="sticky top-0 hidden h-svh flex-col gap-6 border-r border-line bg-paper-sunken px-4 py-5 lg:flex">
        <div className="flex flex-col gap-3 px-2">
          <Link to={role.home} className="text-amanat" aria-label={`${role.label} dashboard`}>
            <Wordmark Mark={MarkArch} size="sm" accent="var(--thread)" />
          </Link>
          <BackLink to="/">Public site</BackLink>
        </div>
        <div className="flex flex-col gap-2">
          <span className="px-3 text-xs font-semibold uppercase tracking-wider text-ink-3">{role.label}</span>
          {nav}
        </div>
        <div className="mt-auto">{footer}</div>
      </aside>

      <div className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-line bg-paper/95 px-4 backdrop-blur-sm lg:hidden">
        <div className="flex items-center gap-3">
          <BackLink to="/"><span className="sr-only sm:not-sr-only">Back</span></BackLink>
          <Link to={role.home} className="text-amanat" aria-label={`${role.label} dashboard`}><Wordmark Mark={MarkArch} size="sm" accent="var(--thread)" /></Link>
        </div>
        <button
          type="button"
          aria-expanded={open}
          ref={menuButton}
          aria-controls="portal-mobile-nav"
          aria-label={open ? 'Close menu' : 'Open menu'}
          onClick={() => setOpen((value) => !value)}
          className="inline-flex size-10 items-center justify-center rounded-[var(--radius-seal)] border border-line"
        >
          {open ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
        </button>
      </div>
      {open && (
        <div id="portal-mobile-nav" className="flex flex-col gap-6 border-b border-line bg-paper-sunken px-4 py-5 lg:hidden">
          {nav}
          {footer}
        </div>
      )}

      <div className="min-w-0">
        <SampleBanner title={live ? 'Local test chain.' : undefined}>
          {live
            ? 'Donations here send real contract transactions on this computer. The AVAX is test currency with no value, and nothing is public.'
            : 'Demo role with sample records. Actions here do not send transactions.'}
        </SampleBanner>
        <main id="portal-main" className="mx-auto max-w-6xl px-4 py-8 sm:px-8 lg:py-10">
          <Suspense fallback={<LoadingState rows={4} />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  )
}
