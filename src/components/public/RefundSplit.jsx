import { Link } from 'react-router'
import { Undo2 } from 'lucide-react'

export default function RefundSplit() {
  return (
    <div className="rounded-lg border border-line bg-paper-raised p-6">
      <div className="flex gap-3">
        <Undo2 className="mt-0.5 size-5 shrink-0 text-seal" aria-hidden="true" />
        <div>
          <h3 className="font-semibold text-ink">Refunds</h3>
          <p className="mt-1 text-sm text-ink-2">
            Only funds still locked in the contract can be refunded; funds already released cannot be recalled.
          </p>
          <Link to="/documentation#refunds" className="mt-3 inline-block text-sm font-medium text-amanat underline underline-offset-2">Refund policy</Link>
        </div>
      </div>
    </div>
  )
}
