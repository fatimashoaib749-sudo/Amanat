# Amanat backend plan

> **Hackathon scope (28 November 2026):** the full backend below is paused. The demo backend is described in [HACKATHON_DEMO.md](HACKATHON_DEMO.md).
>
> **Status.** Phase 0 (setup) was approved and committed on 28 November 2026 as `008b00a`. The **financial (F) and governance (G) decisions, and the answers to Q1–Q8, were approved by the owner on 28 November 2026.** The other items (sign-in, database, hosting, organisation application fields, domains) are still **proposed** and not approved.
>
> For the full requirements, see [BACKEND_CONTEXT.md](../BACKEND_CONTEXT.md). For the whole project, see [PROJECT_CONTEXT.md](../PROJECT_CONTEXT.md).

## Architecture

| Part | Job | Technology | Status |
|---|---|---|---|
| Smart contract (`contracts/`) | Holds every donation and enforces the money rules. It is the source of truth for money. | Solidity 0.8.28, Hardhat 3, OpenZeppelin 5, Avalanche Fuji | Custody approved (F1). Tooling proposed. |
| API server (`server/`) | Off-chain records, an index of contract events, sign-in. | Node 22+, Fastify 5 | In place; sign-in approved (D3, D4) |
| Database | Organisation applications and private documents, campaign content, audits, the event index. | PostgreSQL 18 via Prisma 7.10 | Approved (D1, D2) |
| Evidence files | Receipts and photos. Only their fingerprints go on chain. | IPFS via Pinata, uploaded through the server so the key stays secret | Proposed |
| Shared (`shared/`) | Network settings, event names, rule values, deployed addresses. | Plain JavaScript | In place |

The server never holds donor funds and never decides where money goes. This follows from F1 and G1. **One approved exception (R5):** a release-keeper wallet that holds only gas money may call the contract's public `releaseMilestone` and `checkDeadlines` once they are due. The contract alone decides whether to pay, and pays only the fixed destination.

## Owner-approved decisions (28 November 2026)

### Financial

| # | Decision |
|---|---|
| F1 | The smart contract holds all donations and pays approved milestone destinations (suppliers, shops, hospitals) directly. |
| F2 | A milestone is frozen when weighted freeze votes reach **30% of the campaign's total donations**. Both the total and each voter's weight are snapshotted when the proof is submitted. One platform-wide threshold. |
| F3 | Only donors who contributed before the proof was submitted may vote on it. |
| F4 | Objection window: 48 hours in production, 2 minutes in the demo. A campaign may choose a longer window, never a shorter one. |
| F5a | Donations are rejected once the campaign goal is reached. |
| F5b | A milestone can be released once enough funds are locked to cover it. |
| F5c | Each campaign has a deadline chosen at creation. If the goal isn't reached by the deadline, the campaign becomes refundable. |
| F6a | Donors claim their own refunds. |
| F6b | A campaign becomes refundable after cancellation, after a second freeze, or when it misses its goal by the deadline. |
| F6c | Refund share = the donor's contribution ÷ total donations × the remaining locked balance. |
| F6d | There is no deadline for claiming a refund. |
| F7 | Anyone may deposit recovered funds into the contract. |
| F8 | Supplier advance payments are left out of Phase 1 and come in the supplier-payments phase. |
| F9 | Native AVAX on the Avalanche Fuji testnet. |
| F10 | No platform fee. |
| F11 | No minimum donation, at first. |

### Governance

| # | Decision |
|---|---|
| G1 | One admin wallet on Fuji. The admin may approve and suspend organisations, and pause new donations in an emergency. (Cancelling after a second freeze was removed by Q2.) The admin may **not** change rules, override freezes or move funds. A multisig is required before any real-money deployment. |
| G2 | Rules are fixed when the contract is deployed. Changing them requires a new deployment. Each campaign keeps its original rules. |
| G3 | After a first freeze, the organisation may submit new proof once, which opens a new objection period. A second freeze makes the campaign refundable. |
| G4 | An organisation may cancel its campaign before any funds have been released. (The admin cancel after a second freeze was removed by Q2: that switch is automatic.) |
| G5 | Organisations register on chain and need admin approval. Suspending an organisation stops new donations to its campaigns. Amended by Q6: while suspended, proofs and releases are also paused, and refunds still apply. |
| G6 | Destination wallets are fixed when a campaign is created. |
| G7 | The contract is not upgradeable. Fixes require a new deployment. |
| G8 | The auditor role is off-chain, managed by the backend. |

## Owner answers to Q1–Q8 (28 November 2026)

These answers fill gaps in, or settle contradictions between, F1–F11 and G1–G8. The owner accepted the recommendation for each.

| # | Question | Owner decision |
|---|---|---|
| Q1 | What counts as a "second freeze"? | **The same milestone frozen twice.** Single freezes on two different milestones do not make a campaign refundable. |
| Q2 | G3 (automatic) vs G4/G1 (admin cancels) after a second freeze | **Automatic.** The second freeze makes the campaign refundable immediately. The admin power to cancel after a second freeze is **removed**, which amends G1 and G4. |
| Q3 | Locked funds with no way out (no new proof after a freeze; organisation abandons after a release) | **A completion deadline is chosen at creation** (on or after the funding deadline). If milestones are still unreleased after it, the campaign becomes refundable. |
| Q4 | Which campaigns can receive recovered funds (F7) | **Refundable or completed campaigns.** Recoveries are always claimable pro rata by donors. Active campaigns, and campaigns with no donations, reject deposits. |
| Q5 | A donation that would go past the goal | **Rejected outright.** The contract reports the exact remaining amount. |
| Q6 | A suspended organisation and locked funds | **While suspended, the organisation cannot submit proof and milestones cannot be released.** Refunds, voting, cancellation by the organisation, and the Q3 completion deadline still apply. This amends G5. |
| Q7 | Handing the admin role to a new wallet | **Allowed, through a two-step transfer** (the new wallet must accept). Renouncing the admin role is disabled. |
| Q8 | A destination that is the organisation's own wallet | **Refused** at campaign creation, as is the contract's own address. |

## Implementation choices (not rules; the owner may object)

- Milestones are released strictly in order.
- Anyone may trigger a release or a deadline check once the conditions are met. Money can only ever go to the fixed destination.
- If a payment to a destination fails, for example because the destination is a contract that rejects AVAX, the amount is credited to that destination to withdraw itself. It never returns to the pool.
- Zero-value donations are rejected. This isn't a minimum (F11); a donation simply has to be more than nothing.
- The vote snapshot uses the state at the block before the proof, so "before proof submission" is exact.
- A resubmitted proof takes a fresh snapshot. Donors who gave between the two proofs may vote in the second round (F3).
- Refund pool = the locked balance when the campaign became refundable, plus any recoveries. Each donor's claimable amount = contribution ÷ total donations × pool, minus what they already claimed. Leftover rounding (fractions of a wei) stays in the contract.
- Pausing (G1) blocks new donations only. Votes, releases, refunds and withdrawals still work while paused.
- Safety limits: at most 20 milestones per campaign, objection window at most 365 days, deadline at most 2 years ahead.

## Where the rule values live

The contract takes the minimum objection window and the freeze threshold as **constructor arguments**. They are fixed for that deployment (G2). The demo deployment uses 120 s and the production deployment 172,800 s; both use 3,000 basis points (30%). Each campaign stores its own window (≥ the minimum, F4) when it is created.

| Setting | Default | Where it is set |
|---|---|---|
| Rules profile | `demo` in development, `production` otherwise | `RULES_PROFILE` |
| Objection window, production | 172,800 s (48 h) | `OBJECTION_WINDOW_PRODUCTION_SECONDS` |
| Objection window, demo | 120 s (2 min) | `OBJECTION_WINDOW_DEMO_SECONDS` |
| Freeze threshold | 3,000 basis points (30%) | `FREEZE_THRESHOLD_BPS` |
| Threshold meaning | `campaign_donated` (F2) | `FREEZE_THRESHOLD_BASIS` |

- `shared/index.js` (`DEFAULT_RULES`, `resolveRules()`) matches F2 and F4: the threshold is always measured against campaign donations, and the windows are minimums that a campaign may lengthen.
- The server reads these values from `server/.env` and reports them at `GET /health`.

## Phases

The owner's master prompt (28 November 2026) lists ten phases. How they map onto this plan is awaiting the owner's confirmation:

| This plan | Master prompt phase | Result | Status |
|---|---|---|---|
| 0. Setup | (1) Inspection and architecture | Workspaces, `shared/`, Hardhat project, server skeleton | **Done**, `008b00a` |
| 1. Smart contract | (9) Blockchain, done first | `Amanat.sol` and full local tests. **No Fuji deployment without the owner's explicit approval.** | **Built and tested locally**, not deployed. R1 fixed; R2–R5 decided. |
| 2. Database and server foundation | (2) Database, (3) Authentication | Stack, ER diagram and schema presented for approval first; then migrations, sign-in, roles | Design approved ([PHASE2_DESIGN.md](PHASE2_DESIGN.md), D1–D10); in progress |
| 3. Organisations and campaigns | (4) | Applications, verification, campaign records | Not started |
| 4. Donations and the event index | (5) | Donation records confirmed from the chain | Not started |
| 5. Fund tracking and refunds | (6) | Fund status history, refund records | Not started |
| 6. Suppliers and evidence | (7) | Supplier records, advance payments (F8), evidence uploads | Not started |
| 7. Audit and transparency | (8) | Audit trail, auditor workspace, reports | Not started |
| 8. Frontend integration | (10) | The frontend switched to the demo API behind `VITE_DATA_SOURCE`; design unchanged | **Done for the hackathon demo API** (campaigns, donations, ledger, portals, tracker); Phase 2 API integration still pending. MetaMask Fuji connection added for wallet identity. |
| 9. Hardening and deployment | (10) | Rate limits, upload checks, deployment, docs | Not started |

## Phase 1 report (28 November 2026)

**Built:** `contracts/contracts/Amanat.sol`, which implements F1–F11, G1–G8, Q1–Q8 and the R1 fix. It was tested on Hardhat's local simulated chain only. **Nothing has been deployed to Fuji, and no real or test AVAX was used.**

| File | What it is |
|---|---|
| `contracts/contracts/Amanat.sol` | The contract. Each rule in it is labelled with its decision number. |
| `contracts/contracts/test/TestReceivers.sol` | Test-only helpers: a destination that refuses payment, and a donor that tries to claim twice. Never deployed. |
| `contracts/test/helpers.js` | Shared fixtures and the solvency check |
| `contracts/test/01-…04-*.test.js` | 63 tests: admin limits, organisations, campaigns, donations, proof, voting, release, double freezes, refunds, deadlines and recoveries |

**Run it:** `npm run contracts:test` (or `npm test` for contracts and server).

**Checked by the tests:**
- Successful paths.
- R1: proof is refused until the milestone's amount is locked.
- Every rejection the rules require.
- The Rs 1,000 example: the Rs 400 still locked is refundable, the Rs 600 paid to the shop stays paid, and a later recovery of Rs 600 goes back to the donor.
- Reentrancy.
- A destination that rejects payment.
- Refund rounding.
- The contract always holds exactly what it owes.

**Not yet built:** the deployment script and a Fuji deployment (both need the owner's approval), exporting the ABI to `shared/` (Phase 3), and delivery codes and supplier advances (later phase, F8).

### Risks found in the agreed rules: owner decisions (28 November 2026)

The owner accepted the recommendation for each risk.

| # | Risk | Owner decision | Where it lives |
|---|---|---|---|
| R1 | **Proof before funding.** A proof submitted before donations arrive would snapshot zero, so the donors who later pay for that milestone could never object. | **Fixed.** Proof is accepted only once the milestone's full amount is locked. | `submitProof` in `Amanat.sol`; tests "Proof before funding is blocked (R1)" |
| R2 | **Dilution by friendly donations.** An organisation or a colluding destination could donate through other wallets to keep honest donors below 30%. | **Accepted.** It can't be prevented on chain. Mitigated by off-chain supplier checks (supplier phase) and by suspension, which pauses releases (Q6). | Documented here |
| R3 | **Pause doesn't extend deadlines.** An emergency pause could make a campaign miss its funding goal. | **Accepted.** The outcome is a full refund; no money is lost. The admin should pause only in a genuine emergency. | Documented here |
| R4 | **Suspension can force a refund.** Keeping an organisation suspended past its completion deadline makes the campaign refundable. | **Accepted and documented.** Money can only return to donors. Every suspension and reinstatement is a public event. | Documented here; `OrgSuspended` and `OrgApproved` events |
| R5 | **Releases aren't automatic.** If nobody triggers a release and a deadline passes, a delivered milestone would be refunded instead of paid. | **Approved: a server "release keeper" job.** Once a release is due it calls the public `releaseMilestone` (and `checkDeadlines`). Its wallet holds only enough AVAX for transaction fees. It never holds donor funds and can't choose who is paid: the contract pays only the fixed destination. | To build in the server phases (event index and donations) |

## Other open items

- Payment provider: under F1/F9 donations are on-chain AVAX, so a payment is "verified" by its confirmed blockchain receipt. No fiat provider until one is agreed.
- Advance and balance percentages for supplier payments; how delivery codes reach families.
- Pinata account and key, before evidence uploads.
- Email provider for verification and password reset (D6).

## Progress log

| Date | Change |
|---|---|
| 28 Nov 2026 | Phase 0 committed (`008b00a`). |
| 28 Nov 2026 | F1–F11 and G1–G8 recorded as owner-approved. Q1–Q8 raised, then answered (recommendations accepted). |
| 28 Nov 2026 | Phase 1: `Amanat.sol` built; not deployed. Risks R1–R5 raised. |
| 28 Nov 2026 | R1–R5 decided (recommendations accepted). R1 fixed in `submitProof`; 65 contract and 8 server tests pass. |
| 28 Nov 2026 | Phase 2 design proposed (docs/PHASE2_DESIGN.md): database, sign-in, permissions, schema, API. Decisions D1–D10 awaiting the owner. |
| 28 Nov 2026 | D1–D10 approved (recommendations accepted): PostgreSQL 18, Prisma 7.10, SIWE plus optional email/password, server-side sessions. |
| 28 Nov 2026 | Phase 2 code written (schema, migration, sign-in, sessions, roles, activity log, tests). Waiting for the owner to create the local databases (D9) before the tests can run. |
| 28 Nov 2026 | **Scope changed to a hackathon MVP** (owner). Full backend paused; Phase 2 work kept uncommitted in the working tree. Demo backend built ([HACKATHON_DEMO.md](HACKATHON_DEMO.md)): real Amanat contract on a local simulated Hardhat chain, demo accounts, JSON store, 9 end-to-end API tests passing. Not deployed to Fuji. |
