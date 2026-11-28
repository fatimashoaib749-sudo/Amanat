import { ArrowLeft } from 'lucide-react'
import { useNavigate } from 'react-router'

export default function BackLink({ to = '/', children = 'Back', className = '' }) {
  const navigate = useNavigate()
  const canGoBack = (typeof window !== 'undefined' && Number(window.history.state?.idx ?? 0) > 0)

  return (
    <button
      type="button"
      onClick={() => navigate(canGoBack ? -1 : to)}
      className={`inline-flex items-center gap-1.5 rounded-[var(--radius-seal)] px-1 py-0.5 text-sm font-medium text-ink-2 transition-colors hover:text-ink ${className}`}
    >
      <ArrowLeft className="size-4" aria-hidden="true" />
      {children}
    </button>
  )
}
