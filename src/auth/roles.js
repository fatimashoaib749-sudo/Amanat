/*
 * The roles agreed in PROJECT_CONTEXT.md §4 (plus auditor, confirmed later).
 * `can` / `cannot` come from that table and are shown to users so each
 * portal is honest about its limits. Destination/shop is deferred.
 */
import {
  LayoutDashboard, HandCoins, Vote, Undo2, FolderKanban, FilePlus2, Building, ShieldCheck,
  ListChecks, Snowflake, KeyRound, Activity, ClipboardCheck, ShieldAlert,
} from 'lucide-react'
import { fakeAddr } from '../services/mock/data.js'

export const ROLES = {
  donor: {
    id: 'donor',
    label: 'Donor',
    home: '/donor',
    wallet: fakeAddr('demo-donor'),
    summary: 'Give to campaigns, follow every donation, object to suspicious evidence and claim refunds of locked funds.',
    can: ['Donate and track your own donations', 'Vote to freeze milestones of campaigns you gave to', 'Claim your share of locked funds when a refund applies'],
    cannot: ['Move locked funds', 'Vote on campaigns you didn’t give to', 'Vote twice'],
    nav: [
      ['/donor', 'Overview', LayoutDashboard],
      ['/donor/donations', 'My donations', HandCoins],
      ['/donor/objections', 'Objections', Vote],
      ['/donor/refunds', 'Refunds', Undo2],
    ],
  },
  organisation: {
    id: 'organisation',
    label: 'Organisation',
    home: '/org',
    orgId: 'dadu-riverbank',
    wallet: fakeAddr('dadu-riverbank'),
    summary: 'Create campaigns with milestones and destination wallets, submit evidence and request releases.',
    can: ['Create campaigns once verified', 'Submit evidence for each milestone', 'Request a milestone release after the objection window', 'Post progress updates'],
    cannot: ['Withdraw locked funds', 'Receive donations into its own wallet', 'Change a milestone’s destination after creation'],
    nav: [
      ['/org', 'Overview', LayoutDashboard],
      ['/org/campaigns', 'Campaigns', FolderKanban],
      ['/org/campaigns/new', 'New campaign', FilePlus2],
      ['/org/profile', 'Profile', Building],
    ],
  },
  admin: {
    id: 'admin',
    label: 'Administrator',
    home: '/admin',
    wallet: fakeAddr('demo-admin'),
    summary: 'Verify organisations, review flagged and frozen campaigns, assign roles and audits.',
    can: ['Approve or reject organisation applications', 'Flag campaigns and review frozen cases', 'Assign verifier and auditor roles'],
    cannot: ['Hold or move donor funds', 'Edit or delete anything recorded on chain'],
    nav: [
      ['/admin', 'Overview', LayoutDashboard],
      ['/admin/verification', 'Verification', ShieldCheck],
      ['/admin/campaigns', 'Campaigns', ListChecks],
      ['/admin/frozen', 'Frozen cases', Snowflake],
      ['/admin/roles', 'Roles', KeyRound],
      ['/admin/activity', 'Activity', Activity],
    ],
  },
  auditor: {
    id: 'auditor',
    label: 'Auditor',
    home: '/auditor',
    wallet: fakeAddr('demo-auditor'),
    summary: 'Reconcile payments against evidence for completed campaigns and record findings.',
    can: ['Review evidence and reconcile it with releases', 'Record findings', 'Sign off an audit'],
    cannot: ['Move funds', 'Change on-chain records', 'Mark a campaign audited without a review'],
    nav: [
      ['/auditor', 'Overview', LayoutDashboard],
      ['/auditor/reviews', 'Review queue', ClipboardCheck],
      ['/auditor/findings', 'Findings', ShieldAlert],
    ],
  },
}

export const ROLE_LIST = Object.values(ROLES)
