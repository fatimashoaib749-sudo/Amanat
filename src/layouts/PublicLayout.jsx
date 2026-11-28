import { Suspense, useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router'
import { Menu, X } from 'lucide-react'
import { Wordmark, MarkArch } from '../components/brand/Logo.jsx'
import PatternRule from '../components/brand/PatternRule.jsx'
import ThemeToggle from '../components/ui/ThemeToggle.jsx'
import CurrencyToggle from '../components/ui/CurrencyToggle.jsx'
import Button from '../components/ui/Button.jsx'
import BackLink from '../components/ui/BackLink.jsx'
import { SampleBanner } from '../components/ui/Sample.jsx'
import { LoadingState } from '../components/ui/States.jsx'
import { useSession } from '../auth/session.jsx'
import { isDemoEnabled } from '../services/demoApi.js'

const NAV = [
  ['/campaigns', 'Campaigns'],
  ['/how-it-works', 'How it works'],
  ['/track', 'Track a donation'],
  ['/organisations', 'Organisations'],
  ['/documentation', 'Documentation'],
]

function navClass({ isActive }) {
  return `rounded px-2.5 py-2 whitespace-nowrap text-[0.9375rem] font-medium transition-colors ${
    isActive ? 'text-ink underline decoration-thread decoration-2 underline-offset-[10px]' : 'text-ink-2 hover:text-ink'
  }`
}

export default function PublicLayout() {
  const [open, setOpen] = useState(false)
  const menuButton = useRef(null)
  const { pathname, search, hash } = useLocation()
  const { role } = useSession()
  const [menuPath, setMenuPath] = useState(pathname)
  const locationKey = `${pathname}${search}${hash}`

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

  if (menuPath !== pathname) {
    setMenuPath(pathname)
    setOpen(false)
  }

  return (
    <div className="flex min-h-svh flex-col bg-paper text-ink">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-paper-raised focus:px-3 focus:py-2">
        Skip to content
      </a>

      <header className="sticky top-0 z-40 border-b border-line bg-paper/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:gap-4 sm:px-6">
          <BackLink to="/"><span className="sr-only sm:not-sr-only">Back</span></BackLink>
          <Link to="/" className="shrink-0 text-amanat" aria-label="Amanat home">
            <Wordmark Mark={MarkArch} size="sm" accent="var(--thread)" />
          </Link>

          <nav aria-label="Main" className="ml-4 hidden items-center gap-0.5 xl:flex">
            {NAV.map(([to, label]) => (
              <NavLink key={to} to={to} className={navClass}>{label}</NavLink>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-3">
            <span className="hidden xl:block"><ThemeToggle compact /></span>
            <span className="hidden xl:block"><CurrencyToggle compact /></span>
            <Link to={role ? role.home : '/connect'} className="hidden text-[0.9375rem] font-medium text-ink-2 hover:text-ink sm:block">
              {role ? 'Dashboard' : 'Sign in'}
            </Link>
            <Button as={Link} to="/campaigns" size="sm" className="hidden sm:inline-flex">Donate</Button>
            <button
              type="button"
              className="inline-flex size-10 items-center justify-center rounded-[var(--radius-seal)] border border-line text-ink xl:hidden"
              aria-expanded={open}
              ref={menuButton}
              aria-controls="mobile-nav"
              aria-label={open ? 'Close menu' : 'Open menu'}
              onClick={() => setOpen((value) => !value)}
            >
              {open ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
            </button>
          </div>
        </div>

        {open && (
          <div id="mobile-nav" className="border-t border-line bg-paper px-4 pb-6 xl:hidden">
            <nav aria-label="Main mobile" className="flex flex-col py-2">
              {NAV.map(([to, label]) => (
                <NavLink key={to} to={to} className={({ isActive }) => `border-b border-line py-3.5 text-lg ${isActive ? 'font-semibold text-ink' : 'text-ink-2'}`}>
                  {label}
                </NavLink>
              ))}
            </nav>
            <div className="mt-4 flex items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <ThemeToggle />
                <CurrencyToggle />
              </div>
              <div className="flex items-center gap-3">
                <Link to={role ? role.home : '/connect'} className="font-medium text-ink-2">{role ? 'Dashboard' : 'Sign in'}</Link>
                <Button as={Link} to="/campaigns" size="sm">Donate</Button>
              </div>
            </div>
          </div>
        )}
      </header>

      <ScrollRestoration />
      <SampleBanner title={isDemoEnabled() ? 'Local test chain.' : undefined}>
        {isDemoEnabled()
          ? 'Campaign records and donations come from a local simulated chain on this computer. Transactions are real contract executions; the AVAX has no value.'
          : undefined}
      </SampleBanner>

      <main id="main" className="flex-1" key={locationKey}>
        <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-16 sm:px-6"><LoadingState rows={4} /></div>}>
          <Outlet />
        </Suspense>
      </main>

      <footer className="mt-24 bg-paper-sunken">
        <PatternRule />
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.3fr_1fr_1fr_1fr]">
          <div className="flex flex-col gap-4">
            <span className="text-amanat"><Wordmark Mark={MarkArch} size="md" accent="var(--thread)" /></span>
            <p className="max-w-sm text-sm text-ink-2">
              A charity hub for Pakistan. Donations are held by a smart contract and paid step by step to the people doing the work.
            </p>
          </div>
          <nav aria-label="Footer: explore" className="flex flex-col gap-2 text-sm">
            <h2 className="mb-1 font-semibold text-ink">Explore</h2>
            <Link to="/campaigns" className="text-ink-2 hover:text-ink">Campaigns</Link>
            <Link to="/organisations" className="text-ink-2 hover:text-ink">Organisations</Link>
            <Link to="/map" className="text-ink-2 hover:text-ink">Impact map</Link>
          </nav>
          <nav aria-label="Footer: trust" className="flex flex-col gap-2 text-sm">
            <h2 className="mb-1 font-semibold text-ink">Trust</h2>
            <Link to="/track" className="text-ink-2 hover:text-ink">Track a donation</Link>
            <Link to="/transparency" className="text-ink-2 hover:text-ink">Transparency</Link>
            <Link to="/ledger" className="text-ink-2 hover:text-ink">Ledger</Link>
            <Link to="/library" className="text-ink-2 hover:text-ink">Record library</Link>
          </nav>
          <nav aria-label="Footer: help" className="flex flex-col gap-2 text-sm">
            <h2 className="mb-1 font-semibold text-ink">Help</h2>
            <Link to="/how-it-works" className="text-ink-2 hover:text-ink">How it works</Link>
            <Link to="/documentation" className="text-ink-2 hover:text-ink">Documentation</Link>
            <Link to="/documentation#refunds" className="text-ink-2 hover:text-ink">Refund policy</Link>
            <Link to="/faq" className="text-ink-2 hover:text-ink">FAQ</Link>
            <Link to={role ? role.home : '/connect'} className="text-ink-2 hover:text-ink">{role ? 'Dashboard' : 'Sign in'}</Link>
          </nav>
        </div>
      </footer>
    </div>
  )
}
