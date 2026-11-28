import { ArrowLeft } from 'lucide-react'
import { useNavigate } from 'react-router'

export default function BackLink({ to = '/', children = 'Back', className = '' }) {
  const navigate = useNavigate()

  const onClick = () => {
    const canGoBack = typeof window !== 'undefined' && Number(window.history.state?.idx ?? 0) > 0
    if (canGoBack) navigate(-1)
    else navigate(to, { replace: true })
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-[var(--radius-seal)] px-1 py-0.5 text-sm font-medium text-ink-2 transition-colors hover:text-ink ${className}`}
    >
      <ArrowLeft className="size-4" aria-hidden="true" />
      {children}
    </button>
  )
}
