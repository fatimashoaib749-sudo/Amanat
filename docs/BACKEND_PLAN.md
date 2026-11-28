# Amanat backend plan

> **Status: working plan, not final.** On 28 November 2026 the owner approved starting Phase 0 (project setup). **The decisions below are proposed defaults chosen by Claude Code so that work can continue. The owner has not approved them.** Each one must be confirmed before the phase that depends on it is treated as final. The money flow model (P1) and the meaning of the freeze threshold (P4) are explicitly **not finalised**.
>
> For the full requirements, see [BACKEND_CONTEXT.md](../BACKEND_CONTEXT.md). For the whole project, see [PROJECT_CONTEXT.md](../PROJECT_CONTEXT.md).

## Architecture (proposed)

| Part | Job | Technology |
|---|---|---|
| Smart contract (`contracts/`) | Holds donations and enforces the money rules. It is the source of truth for money. | Solidity 0.8.28, Hardhat 3, OpenZeppelin 5, Avalanche Fuji |
| API server (`server/`) | Stores off-chain records, keeps an index of contract events, handles wallet sign-in. | Node 22+, Fastify 5 |
| Database | Organisation applications and private documents, campaign content, updates, audits, the event index. | SQLite in development, PostgreSQL when deployed (Phase 2) |
| Evidence files | Receipts and photos. Only their fingerprints go on chain. | IPFS via Pinata, uploaded through the server so the key stays secret |
| Shared (`shared/`) | Network settings, event names, default rule values, deployed addresses. | Plain JavaScript |

Design principle, also provisional until P1 is confirmed: the server never signs or sends a transaction that moves funds.

## Proposed defaults (provisional, awaiting owner confirmation)

| # | Topic | Proposed default | Status |
|---|---|---|---|
| P1 | **Money flow / custody** | The contract holds all funds and pays each milestone's destination directly. Refunds come from the contract. No team or organisation wallet holds donor money. | **Not finalised.** BACKEND_CONTEXT.md §18.1. Your original description ("donate to us", "bulk to the organisation", "refund through our wallet") differs from this. |
| P2 | Backend | A separate server and database, as above. | Proposed |
| P3 | Roles and sign-in | Donor (any wallet), organisation (approved in the contract), admin (contract admin wallet), auditor (an off-chain role granted by an admin). Sign-In With Ethereum (SIWE) plus a session cookie. Demo roles stay behind `VITE_DATA_SOURCE=sample`. | Proposed |
| P4 | **Freeze threshold** | 30%, with the exact meaning still to be chosen (see below). | **Not finalised.** Value and definition both configurable. |
| P5 | Objection window | 48 hours in production, 2 minutes in the demo. | Proposed. Configurable. |
| P6 | After a freeze | The organisation may submit new proof once, which opens a new vote. If that milestone is frozen again, the campaign becomes refundable. An admin can review but cannot release. | Proposed |
| P7 | Refunds | Donors claim them, with no deadline. A donor's share is `donation ÷ total donated × locked balance`. Unclaimed money stays in the contract. Money recovered through the courts goes back into the contract with `depositRecovery()`. | Proposed. Depends on P1. |
| P8 | Cancellation | The organisation can cancel before anything is released. An admin can cancel after a second proof has been frozen. | Proposed |
| P9 | Supplier payments | An optional advance percentage per milestone (advance on order, balance on delivery), switched off in demo campaigns. Delivery codes as a Merkle root of code hashes, in Phase 6. | Proposed. Percentages open. |
| P10 | Admin key | A single wallet on Fuji. A multisig before any real money. | Proposed |
| P11 | Currency | Test AVAX, with rupee amounts shown at a sample rate. | Proposed |
| P12 | Domains | Labels only. No domain-specific release rules. | Proposed |
| P13 | Hosting | Render or Railway, plus hosted PostgreSQL (Phase 7). | Proposed |
| P14 | Organisation applications | Name, NGO registration number, registration certificate, contact details and wallet. Documents private, never on chain. | Proposed |

### P4 — what "30%" could mean (needs your choice)

| Option | The milestone is frozen when… |
|---|---|
| A (proposed default) | Freeze votes, weighted by each voter's donation, reach 30% of **everything donated to the campaign**. Donors who don't vote count as "no objection". |
| B | Freeze votes reach 30% of the **money still locked** when the proof was submitted. |
| C | 30% of the **donors who vote** (by weight) choose to freeze. Turnout doesn't matter. |
| D | Counted per donor, not per amount: 30% of **donor wallets**. Easy to game with many small wallets, so not recommended. |

Other open details: whether the threshold is fixed at the moment proof is submitted (so later donations don't shift it), and whether it is set once for the whole platform or per campaign.

## Where the rule values live

The values are not fixed in code. Each layer reads them from configuration, falling back to the proposed defaults:

| Setting | Default | Where it is set |
|---|---|---|
| Rules profile | `demo` in development, `production` otherwise | `RULES_PROFILE` |
| Objection window, production | 172,800 s (48 h) | `OBJECTION_WINDOW_PRODUCTION_SECONDS` |
| Objection window, demo | 120 s (2 min) | `OBJECTION_WINDOW_DEMO_SECONDS` |
| Freeze threshold | 3,000 basis points (30%) | `FREEZE_THRESHOLD_BPS` |
| Threshold meaning | `campaign_donated` (option A) | `FREEZE_THRESHOLD_BASIS` |

- **Shared:** `DEFAULT_RULES` and `resolveRules()` in `shared/index.js`. They validate the values and apply the overrides above.
- **Server:** reads them from `server/.env` (see `server/.env.example`) and reports the active values at `GET /health`.
- **Contract (Phase 1, proposed):** takes the window and threshold as constructor arguments, so a demo deployment and a production deployment use different values without code changes. Whether an admin can change them after deployment is an open question. BACKEND_CONTEXT.md says contract rules shouldn't change after deployment.

## Phases

| Phase | Result | Status |
|---|---|---|
| 0. Setup | npm workspaces, `shared/`, Hardhat project, server skeleton with `/health`, environment templates, Fuji setup guide | Done, not yet committed |
| 1. Smart contract | `Amanat.sol` with organisations, campaigns, donating, proof, voting, release, cancel and refund; full tests; deployed to Fuji | Next. Needs P1 and P4 confirmed before deployment. |
| 2. Server foundation | Database schema and migrations, SIWE sign-in, sessions, role checks | |
| 3. Indexer and public reads | Contract events indexed; public endpoints; frontend reads live data behind `VITE_DATA_SOURCE=live` | |
| 4. Wallet actions | Donate, submit proof (with the IPFS upload), vote, release and refund from the real portals | |
| 5. Off-chain workflows | Organisation applications, admin verification and flagging, audits and findings, campaign updates | |
| 6. Supplier payments and delivery codes | Advance and balance payments, delivery codes | Needs approval |
| 7. Hardening and demo | Rate limits, upload checks, three seeded demo campaigns, deployment, docs | |

## Other open items

- Advance and balance percentages for supplier payments (30/70, 20/80 or tiered).
- How delivery codes reach families, and who confirms delivery in the demo.
- Pinata account and key: the owner provides these before Phase 4.
- The hackathon theme, and whether it changes priorities.
- Prisma's current `latest` release is a release candidate (8.0.0-rc). Choose a stable database library version in Phase 2.
