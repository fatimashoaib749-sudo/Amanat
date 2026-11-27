import { useEffect, useState } from 'react'
import { Sun, Moon, Monitor } from 'lucide-react'

const KEY = 'amanat-theme'
const OPTIONS = [
  { value: 'light', label: 'Light', Icon: Sun },
  { value: 'dark', label: 'Dark', Icon: Moon },
  { value: 'system', label: 'System', Icon: Monitor },
]

function readChoice() {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'light' || v === 'dark' ? v : 'system'
  } catch {
    return 'system'
  }
}

function apply(choice) {
  const dark =
    choice === 'dark' || (choice === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light')
}

/** Light / Dark / System, as an accessible radio group. */
export default function ThemeToggle({ compact = false }) {
  const [choice, setChoice] = useState(readChoice)

  useEffect(() => {
    apply(choice)
    try {
      if (choice === 'system') localStorage.removeItem(KEY)
      else localStorage.setItem(KEY, choice)
    } catch {
      /* storage unavailable: theme still applies for this visit */
    }
    if (choice !== 'system') return
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => apply('system')
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [choice])

  return (
    <div role="radiogroup" aria-label="Colour theme" className="inline-flex rounded-[var(--radius-seal)] border border-line bg-paper-sunken p-0.5">
      {OPTIONS.map(({ value, label, Icon }) => {
        const on = choice === value
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => setChoice(value)}
            className={`inline-flex items-center gap-1.5 rounded-[calc(var(--radius-seal)-2px)] px-2.5 py-1 text-xs font-medium transition-colors ${
              on ? 'bg-paper-raised text-ink shadow-1' : 'text-ink-3 hover:text-ink'
            }`}
          >
            <Icon className="size-3.5" aria-hidden="true" />
            <span className={compact ? "sr-only" : "max-sm:sr-only"}>{label}</span>
          </button>
        )
      })}
    </div>
  )
}
