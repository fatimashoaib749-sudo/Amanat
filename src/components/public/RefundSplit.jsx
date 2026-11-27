import { Undo2, Ban } from 'lucide-react'
import { formatPkr } from '../../lib/format.js'

/**
 * The Rs 1,000 example from PROJECT_CONTEXT.md §6.2: a donor gave Rs 1,000;
 * Rs 600 was already paid out, Rs 400 is still locked. Only the locked part
 * can be returned by the contract.
 */
export default function RefundSplit({ compact = false }) {
  const total = 1000
  const sent = 600
  const locked = total - sent

  return (
    <figure className="rounded-lg border border-line bg-paper-raised p-6">
      <figcaption className="mb-4 text-sm text-ink-2">
        <span className="font-semibold text-ink">Example:</span> a donor gave {formatPkr(total)}. The charity reported {formatPkr(sent)} used, the donor
        thought it was wrong, and donors froze the campaign.
      </figcaption>

      <div role="img" aria-label={`${formatPkr(sent)} already sent to a destination; ${formatPkr(locked)} still locked in the contract.`} className="flex h-14 overflow-hidden rounded-md text-sm font-semibold">
        <div className="flex items-center justify-center bg-thread-soft text-thread-text" style={{ width: `${(sent / total) * 100}%`, border: '1.5px solid var(--thread)' }}>
          {formatPkr(sent)} sent
        </div>
        <div className="flex items-center justify-center bg-seal-soft text-seal" style={{ width: `${(locked / total) * 100}%`, border: '1.5px solid var(--seal)', borderLeft: 0 }}>
          {formatPkr(locked)} locked
        </div>
      </div>

      <div className={`mt-5 grid gap-4 ${compact ? '' : 'md:grid-cols-2'}`}>
        <div className="flex gap-3">
          <Undo2 className="mt-0.5 size-5 shrink-0 text-seal" aria-hidden="true" />
          <div>
            <h3 className="font-semibold text-ink">{formatPkr(locked)}: returned by the contract</h3>
            <p className="text-sm text-ink-2">
              Still locked, so the donor can claim it back from the contract directly{compact ? '.' : ', with no court case and no team wallet in between, as long as the deployed contract’s refund rules apply to this case.'}
            </p>
          </div>
        </div>
        <div className="flex gap-3">
          <Ban className="mt-0.5 size-5 shrink-0 text-ink-3" aria-hidden="true" />
          <div>
            <h3 className="font-semibold text-ink">{formatPkr(sent)}: not automatically refundable</h3>
            <p className="text-sm text-ink-2">
              {compact
                ? 'Already paid to a destination. Blockchain payments can’t be reversed.'
                : 'Already in the destination’s wallet, and blockchain payments cannot be reversed. It could only be recovered through legal action outside the app, or a supplier deposit if one is ever built (proposed, not built). Any money recovered would go back into the contract for donors to claim, never through a team wallet. Recovery is slow and not guaranteed.'}
            </p>
          </div>
        </div>
      </div>
    </figure>
  )
}
