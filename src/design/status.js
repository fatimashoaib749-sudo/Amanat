/*
 * The Amanat status vocabulary.
 *
 * Every state belongs to one SOURCE, and the source decides its shape:
 *   chain     – a fact recorded by the smart contract       → solid chip
 *   evidence  – something an organisation uploaded/claimed  → dashed outline
 *   attested  – a judgement made by a person (reviewer, auditor, admin) → double outline
 *   problem   – something blocked or needing attention      → solid alert chip
 *   neutral   – a lifecycle label with no proof behind it   → plain outline
 *   proposed  – roadmap only, not built                     → dashed, muted
 *
 * These are deliberately NOT interchangeable: "released" is not "spent",
 * "evidence submitted" is not "evidence reviewed", "campaign completed" is
 * not "audit passed".
 */
import {
  Lock,
  ListChecks,
  ArrowUpRight,
  PackageCheck,
  Undo2,
  FileUp,
  Clock,
  Snowflake,
  FileCheck2,
  Hourglass,
  Search,
  ShieldCheck,
  ShieldAlert,
  Flag,
  BadgeCheck,
  Lightbulb,
  HandCoins,
} from 'lucide-react'

export const SOURCES = {
  chain: { label: 'On chain', explain: 'Recorded by the smart contract. Anyone can verify it on Snowtrace.' },
  evidence: { label: 'Submitted', explain: 'Uploaded or claimed by the organisation. Not yet checked by anyone.' },
  attested: { label: 'Reviewed by a person', explain: 'A judgement by a reviewer, auditor or admin. Off chain.' },
  problem: { label: 'Needs attention', explain: 'Something is blocked, frozen or flagged.' },
  neutral: { label: 'Status', explain: 'A lifecycle label. It does not by itself prove anything.' },
  proposed: { label: 'Proposed', explain: 'On the roadmap. Not built and not active.' },
}

/** tone → [text/border colour var, soft background var] */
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
  // Money (on chain)
  donated: {
    label: 'Donation received', source: 'chain', tone: 'seal', Icon: HandCoins,
    plain: 'Your donation reached the smart contract. In Amanat, receiving and locking happen in the same transaction.',
  },
  locked: {
    label: 'Locked in contract', source: 'chain', tone: 'seal', Icon: Lock,
    plain: 'Held by the smart contract’s own address. No person, including the Amanat team, can withdraw it.',
  },
  allocated: {
    label: 'Allocated to milestone', source: 'chain', tone: 'ink', Icon: ListChecks,
    plain: 'Set aside for a specific milestone and destination when the campaign was created. Not paid yet.',
  },
  released: {
    label: 'Released to destination', source: 'chain', tone: 'thread', Icon: ArrowUpRight,
    plain: 'The contract paid the destination (for example a ration shop) directly. Released is not the same as spent.',
  },
  redeemed: {
    label: 'Delivery code redeemed', source: 'chain', tone: 'amanat', Icon: PackageCheck,
    plain: 'A shop entered a valid family code and the delivery was recorded on chain.',
  },
  refunded: {
    label: 'Refunded from contract', source: 'chain', tone: 'ink', Icon: Undo2,
    plain: 'Your share of funds that were still locked was returned by the contract, not by any person’s wallet.',
  },

  // Evidence (submitted, unreviewed)
  proof_submitted: {
    label: 'Evidence submitted', source: 'evidence', tone: 'evidence', Icon: FileUp,
    plain: 'The organisation uploaded a receipt or photo. Its fingerprint (hash) is on chain; nobody has reviewed it yet.',
  },
  objection_open: {
    label: 'Objection window open', source: 'evidence', tone: 'thread', Icon: Clock,
    plain: 'Donors to this campaign can vote to freeze the milestone if the evidence looks wrong.',
  },

  // Problems
  frozen: {
    label: 'Frozen by donors', source: 'problem', tone: 'alert', Icon: Snowflake,
    plain: 'Enough donors objected. Funds for this milestone stay locked; nothing is released.',
  },
  audit_findings: {
    label: 'Audit findings need attention', source: 'problem', tone: 'alert', Icon: ShieldAlert,
    plain: 'An auditor recorded issues that the organisation must address.',
  },

  // Human attestations
  evidence_reviewed: {
    label: 'Evidence reviewed', source: 'attested', tone: 'attested', Icon: FileCheck2,
    plain: 'A reviewer looked at the submitted evidence. This is not a full audit.',
  },
  audit_pending: {
    label: 'Audit pending', source: 'attested', tone: 'ink', Icon: Hourglass,
    plain: 'An audit is expected but has not started.',
  },
  audit_in_progress: {
    label: 'Audit in progress', source: 'attested', tone: 'evidence', Icon: Search,
    plain: 'An auditor is reconciling transactions against evidence.',
  },
  audit_passed: {
    label: 'Audit passed', source: 'attested', tone: 'attested', Icon: ShieldCheck,
    plain: 'An independent auditor reconciled the records and recorded no unresolved findings.',
  },
  org_verified: {
    label: 'Verified organisation', source: 'attested', tone: 'amanat', Icon: BadgeCheck,
    plain: 'Amanat’s verifiers checked this organisation’s registration documents.',
  },

  // Neutral lifecycle labels
  campaign_completed: {
    label: 'Campaign completed', source: 'neutral', tone: 'amanat', Icon: Flag,
    plain: 'All milestones were released. Completed does not mean audited.',
  },
  org_pending: {
    label: 'Verification pending', source: 'neutral', tone: 'ink', Icon: Hourglass,
    plain: 'The organisation has applied. Its documents have not been checked yet.',
  },

  // Roadmap
  proposed: {
    label: 'Proposed, not built', source: 'proposed', tone: 'muted', Icon: Lightbulb,
    plain: 'Discussed for the future. It does not work today.',
  },
}
