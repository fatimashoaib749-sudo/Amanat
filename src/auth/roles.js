import {
  LayoutDashboard, HandCoins, Vote, Undo2, FolderKanban, FilePlus2, Building, ShieldCheck,
  ListChecks, Snowflake, KeyRound, Activity,
} from 'lucide-react'
import { fakeAddr } from '../services/mock/data.js'

export const ROLES = {
  donor: {
    id: 'donor',
    label: 'Donor',
    home: '/donor',
    wallet: fakeAddr('demo-donor'),
    summary: 'Give to campaigns, follow each donation and claim refunds of locked funds.',
    can: ['Track your donations', 'Vote on milestones you funded', 'Claim your share of locked funds'],
    cannot: ['Move locked funds', 'Vote on campaigns you did not fund'],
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
    summary: 'Create campaigns, submit milestone evidence and request releases.',
    can: ['Create campaigns once verified', 'Submit milestone evidence', 'Request a release after the objection window'],
    cannot: ['Withdraw locked funds', 'Receive donations into its own wallet'],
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
    summary: 'Verify organisations, review frozen cases and manage platform roles.',
    can: ['Approve or suspend organisations', 'Review flagged and frozen cases', 'Manage platform roles'],
    cannot: ['Hold or move donor funds', 'Change on-chain records'],
    nav: [
      ['/admin', 'Overview', LayoutDashboard],
      ['/admin/verification', 'Verification', ShieldCheck],
      ['/admin/campaigns', 'Campaigns', ListChecks],
      ['/admin/frozen', 'Frozen cases', Snowflake],
      ['/admin/roles', 'Roles', KeyRound],
      ['/admin/activity', 'Activity', Activity],
    ],
  },
}

export const ROLE_LIST = Object.values(ROLES)
