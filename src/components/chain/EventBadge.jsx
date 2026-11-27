import { HandCoins, ArrowUpRight, FileUp, Vote, FilePlus2 } from 'lucide-react'
import { EVENT_TYPES } from '../../services/ledger.js'

const LOOK = {
  CampaignCreated: { Icon: FilePlus2, color: 'var(--ink-2)', bg: 'var(--paper-sunken)' },
  Donated: { Icon: HandCoins, color: 'var(--seal)', bg: 'var(--seal-soft)' },
  ProofSubmitted: { Icon: FileUp, color: 'var(--evidence)', bg: 'var(--evidence-soft)' },
  VoteCast: { Icon: Vote, color: 'var(--alert)', bg: 'var(--alert-soft)' },
  MilestoneReleased: { Icon: ArrowUpRight, color: 'var(--thread-text)', bg: 'var(--thread-soft)' },
}

/** Contract event type, in the same visual language as the status badges. */
export default function EventBadge({ type }) {
  const { Icon, color, bg } = LOOK[type]
  return (
    <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-seal)] px-2 py-0.5 text-xs font-semibold whitespace-nowrap" style={{ color, background: bg }}>
      <Icon className="size-3.5" aria-hidden="true" />
      {EVENT_TYPES[type].label}
    </span>
  )
}
