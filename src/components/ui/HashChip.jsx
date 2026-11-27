import { useState } from 'react'
import { Copy, Check, ExternalLink } from 'lucide-react'
import { shortHash, SNOWTRACE_FUJI } from '../../lib/format.js'
import { SampleTag } from './Sample.jsx'

/**
 * A transaction hash or wallet address. Real values link to Snowtrace;
 * sample values never do, and always carry a SIMULATED tag.
 */
export default function HashChip({ value, kind = 'tx', sample = false, label }) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* clipboard may be unavailable; value is still visible in the title */
    }
  }

  const href = `${SNOWTRACE_FUJI}/${kind === 'address' ? 'address' : 'tx'}/${value}`

  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {label && <span className="text-xs text-ink-3">{label}</span>}
      <span className="inline-flex items-center rounded-[var(--radius-seal)] border border-line bg-paper-sunken">
        <code className="px-2 py-0.5 font-mono text-[0.8125rem] text-ink-2" title={value}>
          {shortHash(value)}
        </code>
        <button
          type="button"
          onClick={copy}
          className="border-l border-line px-1.5 py-1 text-ink-3 hover:text-ink"
          aria-label={copied ? 'Copied' : `Copy ${kind === 'address' ? 'address' : 'transaction hash'}`}
        >
          {copied ? <Check className="size-3.5" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
        </button>
        {!sample && (
          <a
            href={href}
            target="_blank"
            rel="noreferrer"
            className="border-l border-line px-1.5 py-1 text-ink-3 hover:text-amanat"
            aria-label="View on Snowtrace (opens in a new tab)"
          >
            <ExternalLink className="size-3.5" aria-hidden="true" />
          </a>
        )}
      </span>
      {sample && <SampleTag label="Simulated" />}
    </span>
  )
}
