import { Suspense, useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, ScrollRestoration, useLocation, useNavigate } from 'react-router'
import { Menu, X, LogOut, ArrowUpRight } from 'lucide-react'
import { useSession } from '../auth/session.jsx'
import { Wordmark, MarkArch } from '../components/brand/Logo.jsx'
import ThemeToggle from '../components/ui/ThemeToggle.jsx'
import HashChip from '../components/ui/HashChip.jsx'
import { SampleBanner } from '../components/ui/Sample.jsx'
import { LoadingState } from '../components/ui/States.jsx'

/**
 * Shared shell for every role portal: the same sidebar, typography and
 * status language, with role-specific navigation.
 */
export default function PortalLayout() {
  const { role, signOut } = useSession()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const menuButton = useRef(null)

  // Escape closes the mobile menu and returns focus to its button.
  useEffect(() => {
    if (!open) return
    const onKey = (e) => {
      if (e.key === 'Escape') {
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
          end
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

  const footer = (
    <div className="flex flex-col gap-3 border-t border-line pt-4">
      <div className="flex flex-col gap-1.5">
        <span className="text-xs text-ink-3">Signed in as</span>
        <span className="font-semibold text-ink">Demo {role.label.toLowerCase()}</span>
        <HashChip kind="address" value={role.wallet} sample />
      </div>
      <ThemeToggle />
      <div className="flex flex-col gap-1 text-sm">
        <Link to="/" className="inline-flex items-center gap-1.5 text-ink-2 hover:text-ink">Public site <ArrowUpRight className="size-3.5" aria-hidden="true" /></Link>
        <button type="button" onClick={() => { signOut(); navigate('/connect') }} className="inline-flex items-center gap-1.5 text-left text-ink-2 hover:text-ink">
          <LogOut className="size-3.5" aria-hidden="true" /> Sign out
        </button>
      </div>
    </div>
  )

  return (
    <div className="min-h-svh bg-paper text-ink lg:grid lg:grid-cols-[16rem_1fr]">
      <ScrollRestoration />
      <a href="#portal-main" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-paper-raised focus:px-3 focus:py-2">Skip to content</a>

      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-svh flex-col gap-8 border-r border-line bg-paper-sunken px-4 py-5 lg:flex">
        <Link to={role.home} className="px-2 text-amanat" aria-label={`${role.label} dashboard`}>
          <Wordmark Mark={MarkArch} size="sm" accent="var(--thread)" />
        </Link>
        <div className="flex flex-col gap-2">
          <span className="px-3 text-xs font-semibold uppercase tracking-wider text-ink-3">{role.label}</span>
          {nav}
        </div>
        <div className="mt-auto">{footer}</div>
      </aside>

      {/* Mobile top bar */}
      <div className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-line bg-paper/95 px-4 backdrop-blur-sm lg:hidden">
        <Link to={role.home} className="text-amanat" aria-label={`${role.label} dashboard`}><Wordmark Mark={MarkArch} size="sm" accent="var(--thread)" /></Link>
        <button
          type="button"
          aria-expanded={open}
          ref={menuButton}
              aria-controls="portal-mobile-nav"
          aria-label={open ? 'Close menu' : 'Open menu'}
          onClick={() => setOpen((v) => !v)}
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
        <SampleBanner>
          You’re exploring as a demo {role.label.toLowerCase()} with a simulated wallet. Everything here is sample data, and actions do not send
          transactions.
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
