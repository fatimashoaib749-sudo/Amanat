# Phase 2 design: database, sign-in, permissions and API

> **Status: APPROVED by the owner on 28 November 2026** (all D1–D10 recommendations accepted). Phase 2 implements §5.1 and the Phase 2 rows of §6.2; the other tables are built in their own phases. Owner-approved rules referenced here (F1–F11, G1–G8, Q1–Q8, R1–R5) are in [BACKEND_PLAN.md](BACKEND_PLAN.md).

## 1. The guiding idea: four kinds of record, never mixed

The master prompt asks to keep database records, payment-provider records, blockchain records and audit/evidence records separate. With F1 and F9, **the blockchain is the payment system**: there is no card or bank provider. So the backend keeps four clearly separated kinds of data:

| Kind | Examples | Who is the source of truth | Can the server edit it? |
|---|---|---|---|
| **Confirmed blockchain records** | Donations, votes, releases, refunds, recoveries | The Amanat contract on Avalanche | **No.** They are copied from confirmed events and can only be rebuilt from the chain. |
| **Pending blockchain records** | A transaction hash the frontend reports right after a wallet signs | Nobody yet | Only to mark it confirmed, reverted or dropped once the chain answers |
| **Off-chain platform records** | Accounts, organisation applications, campaign stories, supplier details, notifications | The database | Yes, with permission checks and an activity log |
| **Evidence and audit records** | Invoices, receipts, photos, expenditure reports, auditor findings and sign-offs | The database (files fingerprinted; public evidence also on IPFS) | Append-only reviews; history is kept |

Every API response that carries money says which kind it is (`source: "chain"`, `"chain_pending"` or `"offchain"`). A donation is shown as real **only** once its transaction is confirmed on chain. The live API never returns sample data. Sample data stays in the frontend's sample mode.

### The fund-status ladder

The master prompt lists statuses that must never be treated as interchangeable. Here is where each one comes from:

| Status | Meaning | Source |
|---|---|---|
| Donation received | A `Donated` event is confirmed | Chain |
| Allocated | The milestone amounts fixed when the campaign was created (G6). Donations are pooled, so allocation is per campaign, not per donation. | Chain (`MilestoneDefined`) |
| Locked | `totalDonated − released` while the campaign is active | Chain |
| Released | `MilestoneReleased` is confirmed | Chain |
| Payment completed | The destination actually received it: `paidDirectly = true`, or a later `CreditWithdrawn` | Chain |
| Expenditure reported | The organisation submitted an expenditure report, invoice or receipt for the milestone | Off-chain evidence (its fingerprint may also be the on-chain proof hash) |
| Expenditure verified | An auditor reviewed that evidence and approved it | Off-chain audit record (a human attestation, never "blockchain-verified") |
| Refunded | `Refunded` is confirmed | Chain |

## 2. Recommended technology stack

| Layer | Recommendation | Why |
|---|---|---|
| Database | **PostgreSQL 18** (already installed and running on this machine) | See §2.1 |
| Database access | **Prisma ORM 7.10** (the stable line; 8.0 is still a release candidate) with the official `pg` adapter | A readable schema file, generated migrations, and queries checked before they run. It's the most beginner-friendly of the mature options. |
| Validation | **Zod 4** | One schema validates each request body and documents it |
| Passwords | **Argon2id** via `@node-rs/argon2` | The current recommendation for password hashing. It ships prebuilt for Windows, so nothing needs compiling. |
| Wallet sign-in | **Sign-In With Ethereum (EIP-4361)**, verified with `viem` | Proves the user controls a wallet by signing a free message; no transaction and no gas |
| Sessions | Server-side sessions in a **secure, httpOnly cookie** | See §3.3 |
| HTTP hardening | `@fastify/helmet` (security headers), `@fastify/rate-limit`, `@fastify/cookie` | Standard Fastify plugins |
| Server framework | Fastify 5 (already in place from Phase 0) | Fast, with built-in schema validation and logging |

### 2.1 PostgreSQL or MySQL?

You've worked with MySQL, and MySQL 8 could run Amanat. I recommend PostgreSQL for four concrete reasons:

1. **Big money numbers.** Amounts on chain are in wei (1 AVAX = 10¹⁸ wei). PostgreSQL's `NUMERIC(78,0)` holds any value the contract can produce. MySQL's `DECIMAL` stops at 65 digits. That's enough for realistic AVAX amounts, but it isn't an exact match for the contract.
2. **"Only one active…" rules.** Examples: one open application per organisation, one active admin grant per person. PostgreSQL enforces these with *partial unique indexes*. MySQL has no partial indexes, so each needs a workaround.
3. **Blockchain event data.** Each event's arguments are stored as `JSONB`, which can be indexed and queried. MySQL's JSON is workable but less capable.
4. **Hosting.** The free and cheap managed hosts that fit this project (Render, Railway, Neon, Supabase) offer PostgreSQL. Free managed MySQL is rarer.

What carries over from MySQL: tables, keys, joins and almost all everyday SQL are the same. Prisma also writes most of the queries.

## 3. Sign-in and permissions

### 3.1 Accounts

| Way to sign in | Who uses it | Notes |
|---|---|---|
| **Wallet (SIWE)** | Donors and organisations, always. Admins, for anything on chain. | Every money action is signed in the wallet anyway, so the wallet is the natural identity |
| **Email and password** (optional, linked to the same account) | Auditors and staff without wallets; anyone who wants email notifications | Argon2id hashing. Login lockout after repeated failures. Email verification and password reset need an email provider (D6). |

A **user** can have several wallets and an optional email/password. A wallet belongs to only one user.

### 3.2 Roles

| Role | How it is granted | Where it is enforced |
|---|---|---|
| Public | Nobody signed in | Public read endpoints only |
| Donor | Every signed-in user | Server (their own records) and contract (votes need a donation before the proof) |
| Organisation member | The user's wallet is the organisation's registered wallet, or the user is added as a member | Server for off-chain actions. On-chain actions are allowed only when the organisation's wallet is **Approved in the contract**: the server reads this from the chain and never decides it itself. |
| Admin | A database grant by an existing admin, recorded in the activity log | Server for off-chain actions. On-chain approve, suspend and pause also need the contract's admin wallet signature (G1). |
| Auditor | A database grant by an admin (G8) | Server. **Read access to financial records, plus write access only to audits, findings and evidence reviews.** No endpoint lets an auditor change money, campaign or organisation data. |

Permissions live in one policy file in code (deny by default), not in database tables. The set of roles is small and fixed by the project, and permissions stored as data are easier to misconfigure. Each endpoint declares the permission it needs, and tests try every endpoint with every role.

### 3.3 Sessions rather than JWTs

A session is a long random token, stored only as a hash in the `sessions` table and sent as a `Secure; HttpOnly; SameSite=Lax` cookie.
- **Signing out, or an admin suspending an account, takes effect immediately.** A JWT stays valid until it expires.
- The browser's JavaScript can't read the cookie.
- Requests that change data must also send a CSRF token header, so other sites can't make requests on the user's behalf.

### 3.4 Permission matrix

✓ = allowed, ○ = own records only, ✗ = denied. "Chain" means it happens in the wallet against the contract, not through the API.

| Capability | Public | Donor | Organisation | Admin | Auditor |
|---|---|---|---|---|---|
| Browse campaigns, organisations, ledger, tracker, library | ✓ | ✓ | ✓ | ✓ | ✓ |
| Manage own account, wallets, notifications | ✗ | ○ | ○ | ○ | ○ |
| Donate, vote to freeze, claim refund | ✗ | Chain | Chain | Chain | Chain |
| Report a just-signed transaction hash | ✗ | ○ | ○ | ○ | ○ |
| View own donation history and tracking | ✗ | ○ | ○ | ○ | ○ |
| Submit organisation application and documents | ✗ | ✓ (becomes a member) | ○ | ✗ | ✗ |
| Edit organisation profile, draft campaigns, post updates | ✗ | ✗ | ○ | ✗ | ✗ |
| Upload evidence and expenditure reports | ✗ | ✗ | ○ | ✗ | ✗ |
| Create campaign, submit proof, cancel | ✗ | ✗ | Chain (approved organisations only) | ✗ | ✗ |
| Review applications; view private application documents | ✗ | ✗ | ✗ | ✓ | ✗ |
| Approve or suspend organisations, pause donations | ✗ | ✗ | ✗ | Chain (admin wallet) | ✗ |
| Flag a campaign, resolve flags | ✗ | ✗ | ✗ | ✓ | ✗ |
| Grant or revoke admin and auditor roles | ✗ | ✗ | ✗ | ✓ | ✗ |
| View the full activity log | ✗ | ✗ | ✗ | ✓ | ✓ (read) |
| Review evidence; record findings; sign off audits | ✗ | ✗ | ✗ | ✗ | ✓ (assigned audits) |
| Change donations, releases, refunds or any chain record | ✗ | ✗ | ✗ | ✗ | ✗ |

## 4. ER diagram

The mirrors of chain data are shaded as *derived*: rebuilt from `chain_events` and never edited.

```mermaid
erDiagram
  users ||--o{ user_wallets : has
  users ||--o| password_credentials : "may have"
  users ||--o{ sessions : has
  users ||--o{ role_grants : holds
  users ||--o{ notifications : receives
  users ||--o{ org_members : "belongs to"
  organisations ||--o{ org_members : has
  organisations ||--o{ org_applications : submits
  org_applications ||--o{ org_documents : includes
  organisations ||--o{ campaigns : runs
  campaigns ||--|{ milestones : "split into"
  milestones }o--o| destinations : "pays"
  campaigns ||--o{ campaign_updates : posts
  campaigns ||--o{ evidence_items : "supported by"
  evidence_items ||--o{ evidence_reviews : "reviewed in"
  files ||--o{ evidence_items : "stored as"
  files ||--o{ org_documents : "stored as"
  campaigns ||--o| audits : "audited by"
  audits ||--o{ audit_findings : records
  audits ||--o{ audit_milestone_checks : checks
  users ||--o{ audits : "auditor of"
  campaigns ||--o{ campaign_flags : "flagged in"
  chain_transactions ||--o{ chain_events : emits
  chain_events ||--o| donations : "derived"
  chain_events ||--o| freeze_votes : "derived"
  chain_events ||--o| releases : "derived"
  chain_events ||--o| refund_claims : "derived"
  chain_events ||--o| recovery_deposits : "derived"
  campaigns ||--o{ donations : receives
  campaigns ||--o{ refund_claims : "refunds"
  milestones ||--o{ freeze_votes : "voted on"
  milestones ||--o| releases : "released by"
```

Text version of the core relationships:

```
Organisation 1─* Campaign 1─* Milestone *─0..1 Destination
     │               │            ├─* FreezeVote   (derived from chain)
     │               │            └─0..1 Release   (derived from chain)
     │               ├─* Donation     (derived)   *─ donor wallet ─ User (if linked)
     │               ├─* RefundClaim  (derived)
     │               ├─* EvidenceItem 1─* EvidenceReview
     │               └─0..1 Audit 1─* AuditFinding
     └─* Application 1─* OrgDocument ─ File (private)
User 1─* Wallet · 1─0..1 Password · 1─* Session · 1─* RoleGrant · 1─* Notification
ChainTransaction 1─* ChainEvent ─► (Donation | FreezeVote | Release | RefundClaim | RecoveryDeposit)
```

## 5. Schema

Shared conventions:
- `id` is a UUID unless noted.
- Timestamps are `timestamptz` (UTC).
- Wallet addresses are `char(42)`, stored lowercase, with `CHECK (addr ~ '^0x[0-9a-f]{40}$')`.
- Hashes are `char(66)` with a matching check.
- Money is `numeric(78,0)` in wei, with `CHECK (>= 0)`.
- `created_at` and `updated_at` are on every off-chain table.
- Text lengths are capped.
- Deleting a parent row never silently deletes evidence, money or audit records: foreign keys use `RESTRICT`.

### 5.1 Identity and access (built in Phase 2)

| Table | Key fields | Constraints and validation |
|---|---|---|
| `users` | `id`; `display_name varchar(80)?`; `email citext? UNIQUE`; `email_verified_at?`; `status enum(active, suspended)` | Email format checked by the API; case-insensitive uniqueness |
| `user_wallets` | `id`; `user_id → users`; `address char(42) UNIQUE`; `is_primary bool`; `linked_at` | One wallet, one user; at most one primary per user (partial unique index) |
| `password_credentials` | `user_id PK → users`; `password_hash text` (Argon2id); `failed_attempts int`; `locked_until?` | Never returned by any endpoint |
| `auth_nonces` | `nonce varchar(32) PK`; `address`; `issued_at`; `expires_at`; `used_at?` | Single use; expires after 10 minutes |
| `sessions` | `token_hash char(64) PK`; `user_id → users`; `expires_at`; `last_seen_at`; `revoked_at?`; `user_agent varchar(200)` | The raw token is never stored |
| `role_grants` | `id`; `user_id → users`; `role enum(admin, auditor)`; `granted_by → users`; `granted_at`; `revoked_at?`; `reason text` | One **active** grant per (user, role), via a partial unique index; history is kept |
| `activity_log` | `id bigserial`; `actor_user_id?`; `actor_wallet?`; `action varchar(60)`; `entity_type`; `entity_id`; `before jsonb?`; `after jsonb?`; `request_id`; `created_at` | **Append-only**: a database trigger rejects UPDATE and DELETE. Covers "who, what changed, when, which record". |
| `idempotency_keys` | `(user_id, key) PK`; `route`; `request_hash`; `response_status`; `response_body jsonb`; `created_at` | A repeated POST with the same key returns the first result instead of creating a duplicate |

### 5.2 Organisations and destinations (Phase 3)

| Table | Key fields | Constraints and validation |
|---|---|---|
| `organisations` | `id`; `wallet_address UNIQUE`; `name varchar(100)`; `slug UNIQUE`; `about text`; `province`, `district`, `city`; `lat`, `lng numeric(7,4)` (city level only); `website?`; mirrored `chain_status enum(none, pending, approved, suspended)`, `chain_status_block` | `chain_status` comes only from contract events |
| `org_members` | `(org_id, user_id) PK`; `member_role enum(owner, staff)` | At least one owner |
| `org_applications` | `id`; `org_id`; `submitted_by`; `status enum(draft, submitted, under_review, approved, rejected, withdrawn)`; `registration_number varchar(50)`; `contact_name`, `contact_email`, `contact_phone`; `decided_by?`, `decided_at?`, `decision_reason?` | One open application per organisation (partial unique index); a rejection needs a reason |
| `org_documents` | `id`; `application_id`; `kind enum(registration_certificate, tax_certificate, other)`; `file_id → files` | Files are always `private`; only admins and the organisation can read them |
| `destinations` | `id`; `wallet_address UNIQUE`; `name`; `kind enum(shop, hospital, school, supplier, transport, other)`; `district`; `verification_status enum(unverified, pending, verified, rejected)`; `verified_by?`, `verified_at?`; `added_by_org?` | Supplier deposits and advances (F8) come in their own phase |

### 5.3 Campaigns (Phase 3), with their chain mirror (Phase 4)

| Table | Key fields | Notes |
|---|---|---|
| `campaigns` | `id`; `chain_campaign_id bigint? UNIQUE` (null while a draft); `org_id`; `title varchar(120)`, `title_ur?`; `summary`; `story`; `domain enum(flood, food, medical, education, zakat, qarz)` (matching the frontend's domains); `province`, `district`; `cover_file_id?`; `metadata_hash char(66)` (must match the hash sent to the contract); `listing_status` (D10); mirrored chain fields: `goal_wei`, `total_donated_wei`, `released_wei`, `refund_pool_wei`, `refund_claimed_wei`, `funding_deadline`, `completion_deadline`, `objection_window_s`, `freeze_threshold_bps`, `chain_status enum(active, completed, refundable)`, `refund_reason`, `synced_block` | Mirrored fields are written only by the indexer |
| `milestones` | `id`; `campaign_id`; `index smallint`, `UNIQUE(campaign_id, index)`; `title`; `description`; `amount_wei`; `destination_address`; `destination_id?`; mirrored `state enum(pending, proof_submitted, frozen, released)`, `freeze_count`, `round`, `proof_hash?`, `objection_ends_at?`, `snapshot_total_wei?`, `freeze_votes_wei`, `released_tx?`, `paid_directly?` | Amounts and destinations come from `MilestoneDefined` |
| `campaign_updates` | `id`; `campaign_id`; `author_id`; `body varchar(2000)`; `created_at` | Public posts, such as "200 bags delivered today" |
| `campaign_flags` | `id`; `campaign_id`; `flagged_by`; `reason`; `status enum(open, resolved, dismissed)`; `resolved_by?`, `resolved_at?` | Admin only; off-chain (the admin has no on-chain power over campaigns) |

### 5.4 Blockchain records (Phase 4)

| Table | Key fields | Notes |
|---|---|---|
| `chain_transactions` | `hash char(66) PK`; `status enum(reported, pending, confirmed, reverted, dropped)`; `from_address`, `to_address`; `block_number?`; `block_time?`; `reported_by?`; `confirmed_at?` | The frontend may *report* a hash; only the indexer can mark it confirmed |
| `chain_events` | `id bigserial`; `tx_hash → chain_transactions`; `log_index int`; `UNIQUE(tx_hash, log_index)`; `block_number`, `block_hash`; `event_name`; `chain_campaign_id?`; `args jsonb`; `removed bool` | The unique key means an event is never counted twice; `removed` handles chain reorganisations |
| `indexer_cursor` | `name PK`; `last_block`; `last_block_hash`; `updated_at` | Where the indexer resumes after a restart |
| `donations`, `freeze_votes`, `releases`, `refund_claims`, `recovery_deposits` | `event_id UNIQUE → chain_events`, plus typed columns (campaign, wallet, amount, milestone, round, weight, `paid_directly`…) | **Derived** projections for fast queries; rebuildable from `chain_events` at any time |

### 5.5 Files, evidence and audits (Phases 6–7)

| Table | Key fields | Notes |
|---|---|---|
| `files` | `id`; `uploaded_by`; `sha256 char(64)`; `size_bytes` (limit, D8); `mime_type` (allow-list: PDF, JPEG, PNG, WebP); `visibility enum(private, public)`; `storage enum(local, ipfs)`; `storage_key`; `ipfs_cid?` | The type is checked by the file's contents, not its name; images have location metadata stripped |
| `evidence_items` | `id`; `campaign_id`; `milestone_index?`; `kind enum(invoice, receipt, photo, expenditure_report, supplier_document, project_update)`; `file_id`; `title`; `description`; `amount_claimed_wei?`; `submitted_by`; `review_status enum(submitted, under_review, approved, rejected)`; `proof_tx?` | `proof_tx` links it to the on-chain `ProofSubmitted` when its hash was used |
| `evidence_reviews` | `id`; `evidence_id`; `reviewer_id`; `decision enum(under_review, approved, rejected)`; `note`; `created_at` | Append-only history; `review_status` always matches the latest review |
| `audits` | `id`; `campaign_id`; `auditor_id`; `assigned_by`; `status enum(pending, in_progress, findings, passed)`; `summary?`; `signed_off_at?` | One open audit per campaign (partial unique index); only completed campaigns |
| `audit_milestone_checks` | `(audit_id, milestone_id) PK`; `checked_by`; `checked_at`; `note` | The auditor's "reviewed" ticks |
| `audit_findings` | `id`; `audit_id`; `severity enum(minor, major)`; `description`; `evidence_id?`; `created_by`; `resolved_at?`, `resolution_note?` | "Audit passed" is impossible while findings are unresolved |

### 5.6 Notifications (Phase 5 onwards)

| Table | Key fields | Notes |
|---|---|---|
| `notifications` | `id`; `user_id`; `kind varchar(40)`; `title`; `body`; `link?`; `entity_type?`, `entity_id?`; `created_at`; `read_at?` | In-app first; email after D6. Triggered by confirmed chain events (proof submitted on a campaign you funded, refund available…) and by reviews. |

### 5.7 Entities from the master prompt that are deliberately *not* separate tables

| Entity | Decision | Reason |
|---|---|---|
| Roles, Permissions | An enum, plus a permissions policy in code | The role set is fixed by the project; permissions stored as data are easier to misconfigure (§3.2) |
| Payments | Not separate | Under F1 and F9 a payment *is* the on-chain donation, so a second table would duplicate `donations`. A `payments` table can be added if a fiat provider is ever approved. |
| Fund allocations | They are `milestones` | Allocation is fixed per campaign at creation (G6) |
| Fund release records | `releases` | Derived from `MilestoneReleased` |
| Refund requests | `refund_claims`, with no approval workflow | F6a: donors claim directly from the contract, with no request or approval step. Adding one would invent a refund condition. |
| Supplier payments | `releases` to a destination (plus credit withdrawals) | Advance payments (F8) are added in the supplier phase |
| Audit logs | `activity_log` | Named so it isn't confused with `audits` (financial audits) |

## 6. API structure

### 6.1 Conventions

- **Base path:** `/api/v1`. Bodies are JSON, except file uploads, which use `multipart/form-data`.
- **Amounts:** `{ "wei": "4000000000000000000", "avax": "4" }`, sent as strings so no precision is lost.
- **Times:** ISO 8601 in UTC.
- **Source label:** money and record responses include `source` (`chain` / `chain_pending` / `offchain`). Chain records also include `txHash`, `blockNumber` and `confirmations`.
- **Lists:** `?limit=` (at most 100) and `?cursor=`. The response is `{ "data": [...], "nextCursor": "…" | null }`.
- **Errors:** `{ "error": { "code": "VALIDATION_FAILED", "message": "…", "details": [...], "requestId": "…" } }`.
- **Status codes:**
  - 200 OK, 201 Created, 204 No Content
  - 400 invalid input, 401 not signed in, 403 not allowed, 404 not found
  - 409 conflict or duplicate, 413 file too large, 415 unsupported file type
  - 422 a business rule refused it, 429 rate limited, 500 server error (details logged, never shown)
- **Creating records:** POSTs that create records accept an `Idempotency-Key` header.
- **Cookie-session writes:** need the `X-CSRF-Token` header.
- **Rate limits:** stricter on sign-in, password and upload routes.

### 6.2 Endpoints by module

| Module | Endpoints | Access | Phase |
|---|---|---|---|
| Health | `GET /health` | Public | Done |
| Auth | `POST /auth/siwe/nonce`, `POST /auth/siwe/verify`, `POST /auth/register` (email/password), `POST /auth/login`, `POST /auth/logout`, `GET /auth/session`, `GET /auth/csrf` | Public / signed in | 2 |
| Users | `GET /me`, `PATCH /me`, `POST /me/wallets` (link with SIWE), `DELETE /me/wallets/:address`, `POST /me/password` | Signed in (own) | 2 |
| Admin: roles | `GET /admin/roles`, `POST /admin/roles` (grant), `DELETE /admin/roles/:grantId` (revoke) | Admin | 2 |
| Activity | `GET /admin/activity` | Admin; Auditor (read) | 2 |
| Organisations | `GET /organisations`, `GET /organisations/:slug`, `POST /organisations/applications`, `GET/PATCH /org/profile`, `POST /org/applications/:id/documents` | Public / Organisation | 3 |
| Admin: organisations | `GET /admin/applications`, `GET /admin/applications/:id`, `POST /admin/applications/:id/decision` | Admin | 3 |
| Campaigns | `GET /campaigns?domain=&status=`, `GET /campaigns/:id`, `POST /org/campaigns/drafts`, `PATCH /org/campaigns/drafts/:id`, `GET /org/campaigns[/:id]`, `POST /org/campaigns/:id/updates` | Public / Organisation | 3 |
| Admin: campaigns | `GET /admin/campaigns`, `POST /admin/campaigns/:id/flags`, `PATCH /admin/flags/:id` | Admin | 3 |
| Blockchain | `POST /chain/transactions` (report a hash), `GET /chain/transactions/:hash`, `GET /ledger?type=&q=`, `GET /ledger/stats`, `GET /track?q=` (tx hash or wallet) | Signed in / Public | 4 |
| Donations | `GET /me/donations`, `GET /me/donations/:txHash`, `GET /campaigns/:id/donations/latest` | Own / Public | 4 |
| Fund tracking and refunds | `GET /campaigns/:id/funds` (the ladder in §1), `GET /campaigns/:id/flow`, `GET /me/objections`, `GET /me/refunds` (claimable amounts read from the contract) | Public / Own | 5 |
| Suppliers | `GET /destinations/:address`, `POST /org/destinations`, `POST /admin/destinations/:id/verification` | Public / Organisation / Admin | 6 |
| Evidence | `POST /org/evidence` (upload, returns the fingerprint), `GET /campaigns/:id/evidence`, `GET /evidence/:id/file` (public files only) | Organisation / Public | 6 |
| Audits | `GET /auditor/queue`, `GET /auditor/audits/:id`, `POST /auditor/audits/:id/checks`, `POST /auditor/audits/:id/findings`, `POST /auditor/audits/:id/signoff`, `POST /auditor/evidence/:id/reviews`, `POST /admin/audits` (assign) | Auditor / Admin | 7 |
| Transparency | `GET /stats`, `GET /library`, `GET /library/:id.csv`, `GET /map/points` | Public | 7 |
| Notifications | `GET /me/notifications`, `POST /me/notifications/:id/read` | Own | 5 |
| Dashboards | `GET /me/dashboard`, `GET /org/dashboard`, `GET /admin/dashboard`, `GET /auditor/dashboard` | By role | 5–7 |

A full request and response reference (`docs/API.md`) will be written alongside each phase's endpoints, with examples and error codes.

### 6.3 How the existing frontend maps onto the API

The frontend's `src/services/` functions keep the same names and return shapes. In live mode they call these endpoints; in sample mode nothing changes (Phase 8).

| Frontend function | Endpoint |
|---|---|
| `getCampaigns`, `getCampaign` | `GET /campaigns`, `GET /campaigns/:id` |
| `getOrganisations`, `getOrganisation` | `GET /organisations`, `GET /organisations/:slug` |
| `getPlatformStats`, `getNetworkStats` | `GET /stats`, `GET /ledger/stats` |
| `getLedger`, `getTransaction` | `GET /ledger`, `GET /chain/transactions/:hash` |
| `getLatestDonations`, `trackDonation`, `getFlow` | `GET /campaigns/:id/donations/latest`, `GET /track`, `GET /campaigns/:id/flow` (and a platform-wide flow) |
| `getLibrary`, `csvFor` | `GET /library`, `GET /library/:id.csv` |
| `getDonorDonations`, `getDonorDonation`, `getDonorObjections`, `getDonorRefunds` | `GET /me/donations[/:txHash]`, `GET /me/objections`, `GET /me/refunds` |
| `getOrgDashboard`, `getOrgCampaign` | `GET /org/dashboard`, `GET /org/campaigns/:id` |
| `getApplications`, `getAllCampaigns`, `getFrozenCases`, `getRoleAssignments`, `getActivity` | `GET /admin/applications`, `/admin/campaigns`, `/admin/campaigns?state=frozen`, `/admin/roles`, `/admin/activity` |
| `getAuditQueue`, `getAuditCase` | `GET /auditor/queue`, `GET /auditor/audits/:id` |
| `trackerExamples` | None: sample mode only |

## 7. Phase 2 scope if approved

**What gets built:**
1. A PostgreSQL database for development and a separate one for tests, both on your local PostgreSQL 18.
2. The Prisma schema for §5.1, its first migration, and the append-only trigger on `activity_log`.
3. Sign-in by SIWE, and by email and password; sessions, CSRF protection and rate limits.
4. The roles, the policy module and the role-grant endpoints.
5. Activity logging for every change.
6. Tests: registration and login, wrong passwords, lockout, replayed or expired nonces, someone else's signature, CSRF, expired or revoked sessions, the role matrix for every new endpoint, idempotency, and that the activity log can't be edited.

The tables in §5.2–5.6 are created in their own phases, each with its own migration and tests.

## 8. Decisions D1–D10 (approved 28 November 2026: every recommendation accepted)

| # | Decision | Approved choice (in bold) |
|---|---|---|
| D1 | Database | **PostgreSQL 18** (§2.1), or MySQL 8 if you prefer |
| D2 | Database access | **Prisma 7.10** (stable); alternatives are Drizzle or hand-written SQL |
| D3 | Sign-in methods | **Wallet (SIWE) for everyone, plus optional email and password linked to the same account** |
| D4 | Session type | **Server-side session cookie**, not JWT (§3.3) |
| D5 | Off-chain admins | **Several staff users may hold the backend admin role** for reviews and flags, while on-chain approve, suspend and pause still need the single admin wallet (G1). Or: only the person holding the admin wallet. |
| D6 | Email | Choose a provider later. **Until then, password sign-in works, but email verification and password reset are logged to the console in development only.** |
| D7 | Personal data | **Minimum**: wallet, optional display name and email for users; contact details only for organisation applications; no beneficiary data, ever |
| D8 | Upload limits | **10 MB per file; PDF, JPEG, PNG and WebP only** |
| D9 | Local database credentials | **You** create the `amanat` database user and the `amanat_dev` / `amanat_test` databases with a few SQL lines I'll give you (§9), so I never handle your PostgreSQL admin password. The connection string goes in `server/.env`, which git ignores. |
| D10 | Campaign listing review | The master prompt mentions admins approving campaigns. On chain, any approved organisation can create a campaign, and the admin has no power over it (G1). Options: **(A) campaigns appear on the site as soon as they are on chain; admins can only *flag* them, with a public warning**; (B) campaigns stay hidden until an admin lists them. B gives the admin off-chain power you didn't grant, so A is recommended. |

## 9. Local database setup (D9)

You do these steps yourself, so your PostgreSQL passwords are never shared.

**1.** Open PostgreSQL's command-line client as the `postgres` admin user. It asks for the password you chose when installing PostgreSQL:

```powershell
& "C:\Program Files\PostgreSQL\18\bin\psql.exe" -U postgres
```

**2.** At the `postgres=#` prompt, run these three lines. Replace `choose-a-password` with a new password **made of letters and digits only**, so it needs no escaping in a URL:

```sql
CREATE ROLE amanat LOGIN PASSWORD 'choose-a-password';
CREATE DATABASE amanat_dev OWNER amanat;
CREATE DATABASE amanat_test OWNER amanat;
```

Then type `\q` to leave.

**3.** Create `server/.env` from the template:

```powershell
Copy-Item server\.env.example server\.env
```

**4.** In `server/.env`, fill in the two database lines with the password from step 2:

```
DATABASE_URL=postgresql://amanat:choose-a-password@localhost:5432/amanat_dev
TEST_DATABASE_URL=postgresql://amanat:choose-a-password@localhost:5432/amanat_test
```

`server/.env` is ignored by git and never committed. `npm test` rebuilds **only** `amanat_test`: it refuses any database whose name doesn't end in `_test`. Your development data in `amanat_dev` is changed only when you run `npm run db:migrate -w @amanat/server`.
