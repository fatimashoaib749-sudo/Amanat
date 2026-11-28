import {
  Lock,
  ListChecks,
  ArrowUpRight,
  Undo2,
  FileUp,
  Clock,
  Snowflake,
  Hourglass,
  Flag,
  BadgeCheck,
  HandCoins,
} from 'lucide-react'

export const SOURCES = {
  chain: { label: 'Contract record', explain: 'Recorded by the smart contract and shown with its transaction reference.' },
  evidence: { label: 'Submitted', explain: 'Uploaded by the organisation. Not yet checked by anyone.' },
  attested: { label: 'Verified', explain: 'Checked by Amanat or a named reviewer. Off chain.' },
  problem: { label: 'Needs attention', explain: 'Something is blocked or frozen.' },
  neutral: { label: 'Status', explain: 'A lifecycle label. It does not by itself prove anything.' },
}

export const TONES = {
  seal: ['var(--seal)', 'var(--seal-soft)'],
  thread: ['var(--thread-text)', 'var(--thread-soft)'],
  amanat: ['var(--amanat)', 'var(--amanat-soft)'],
  evidence: ['var(--evidence)', 'var(--evidence-soft)'],
  attested: ['var(--attested)', 'var(--attested-soft)'],
  alert: ['var(--alert)', 'var(--alert-soft)'],
  ink: ['var(--ink-2)', 'var(--paper-sunken)'],
  muted: ['var(--ink-3)', 'transparent'],
}

export const STATUSES = {
  donated: {
    label: 'Donation received', source: 'chain', tone: 'seal', Icon: HandCoins,
    plain: 'The donation reached the smart contract. Receiving and locking happen in the same transaction.',
  },
  locked: {
    label: 'Locked in contract', source: 'chain', tone: 'seal', Icon: Lock,
    plain: 'Held by the contract. No person can withdraw it.',
  },
  allocated: {
    label: 'Allocated to milestone', source: 'chain', tone: 'ink', Icon: ListChecks,
    plain: 'Set aside for a milestone and destination when the campaign was created. Not paid yet.',
  },
  released: {
    label: 'Released to destination', source: 'chain', tone: 'thread', Icon: ArrowUpRight,
    plain: 'The contract paid the destination directly. Released is not the same as delivered.',
  },
  refunded: {
    label: 'Refunded from contract', source: 'chain', tone: 'ink', Icon: Undo2,
    plain: 'Your share of funds that were still locked was returned by the contract.',
  },
  proof_submitted: {
    label: 'Evidence submitted', source: 'evidence', tone: 'evidence', Icon: FileUp,
    plain: 'The organisation submitted a file fingerprint. Nobody has checked the file yet.',
  },
  objection_open: {
    label: 'Objection window open', source: 'evidence', tone: 'thread', Icon: Clock,
    plain: 'Donors to this campaign can vote to freeze the milestone if the evidence looks wrong.',
  },
  frozen: {
    label: 'Frozen by donors', source: 'problem', tone: 'alert', Icon: Snowflake,
    plain: 'Enough donors objected. Funds for this milestone stay locked.',
  },
  org_verified: {
    label: 'Verified organisation', source: 'attested', tone: 'amanat', Icon: BadgeCheck,
    plain: 'Amanat checked this organisation’s registration details.',
  },
  campaign_completed: {
    label: 'Campaign completed', source: 'neutral', tone: 'amanat', Icon: Flag,
    plain: 'All milestones were released.',
  },
  org_pending: {
    label: 'Verification pending', source: 'neutral', tone: 'ink', Icon: Hourglass,
    plain: 'The organisation has applied. Its details have not been checked yet.',
  },
}
