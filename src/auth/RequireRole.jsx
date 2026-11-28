import { Link, Navigate, useLocation } from 'react-router'
import { Lock } from 'lucide-react'
import { useSession } from './session.jsx'
import Button from '../components/ui/Button.jsx'

export default function RequireRole({ role, children }) {
  const { role: current } = useSession()
  const { pathname, search, hash } = useLocation()

  if (!current) {
    const next = `${pathname}${search}${hash}`
    return <Navigate to={`/connect?next=${encodeURIComponent(next)}`} replace />
  }

  if (current.id !== role) {
    return (
      <div className="mx-auto flex min-h-svh max-w-lg flex-col items-start justify-center gap-4 px-6">
        <Lock className="size-8 text-ink-3" aria-hidden="true" />
        <h1 className="font-display text-3xl text-ink">This page is for a different role</h1>
        <p className="text-ink-2">
          You are signed in as <strong className="text-ink">{current.label}</strong>. Switch accounts to open this page.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button as={Link} to={current.home}>Go to your dashboard</Button>
          <Button as={Link} to="/connect" variant="secondary">Switch account</Button>
        </div>
      </div>
    )
  }

  return children
}
