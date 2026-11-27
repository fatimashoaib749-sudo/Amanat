import { Link, Navigate, useLocation } from 'react-router'
import { Lock } from 'lucide-react'
import { useSession } from './session.jsx'
import Button from '../components/ui/Button.jsx'

/**
 * Route guard. Signed-out visitors go to /connect; signed-in users of a
 * different role see a refusal and nothing from the restricted portal.
 */
export default function RequireRole({ role, children }) {
  const { role: current } = useSession()
  const { pathname } = useLocation()

  if (!current) return <Navigate to={`/connect?next=${encodeURIComponent(pathname)}`} replace />

  if (current.id !== role) {
    return (
      <div className="mx-auto flex min-h-svh max-w-lg flex-col items-start justify-center gap-4 px-6">
        <Lock className="size-8 text-ink-3" aria-hidden="true" />
        <h1 className="font-display text-3xl text-ink">This area isn’t available to your role</h1>
        <p className="text-ink-2">
          You’re signed in as <strong className="text-ink">{current.label}</strong>. This page belongs to a different role, so none of its
          information is shown.
        </p>
        <div className="flex gap-3">
          <Button as={Link} to={current.home}>Go to your dashboard</Button>
          <Button as={Link} to="/connect" variant="secondary">Switch role</Button>
        </div>
      </div>
    )
  }

  return children
}
