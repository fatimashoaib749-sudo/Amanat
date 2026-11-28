# Amanat backend: a guide for frontend developers

Everything you need to call the hackathon demo backend from the React app. For how to run it and the full feature list, see [HACKATHON_DEMO.md](HACKATHON_DEMO.md).

## 1. What it's made of

| Layer | Technology | Where |
|---|---|---|
| Language | **JavaScript (ES modules)**, no TypeScript; use **Node 24** for server scripts | everywhere |
| Web framework | **Fastify 5**, a REST/JSON API | `server/src/mvp/` |
| Validation | **Zod 4**: every request body and query is checked | `server/src/mvp/routes.js` |
| Smart contract | **Solidity 0.8.28**, OpenZeppelin 5, built and tested with **Hardhat 3** | `contracts/contracts/Amanat.sol` |
| Blockchain | A **local Hardhat test chain** (chain id 31337) on the developer's machine. **Simulated**: not Avalanche, no real money. | started by `npm run demo` |
| Blockchain library | **viem**, which calls the contract and reads its events | `server/src/mvp/chain.js` |
| Database | **MySQL 8** (`amanat_demo`) through `mysql2`; falls back to a JSON file if MySQL isn't configured | `server/src/mvp/store-mysql.js` |
| Repository | **npm workspaces**: `server/`, `contracts/`, `shared/` beside the frontend | root `package.json` |

**How a request flows:**

```
React app ──HTTP JSON──▶ Fastify API (port 8788) ──viem──▶ Amanat contract on the local chain
                                    │                                    │
                                    └── MySQL: titles, descriptions,  ◀── events
                                        and a copy of every event
```

**The contract is the source of truth for money and status.** The API never calculates a balance itself; it reads it from the contract. MySQL only stores text (campaign titles, milestone names, proof labels) and a readable copy of the events.

## 2. Running it

```powershell
nvm use 24.16.0
$env:PORT=8788
npm run demo -w @amanat/server
```

This starts the chain and the API on `http://127.0.0.1:8788`, deploys the contract and creates two demo campaigns. Port `8787` is used by the separate Phase 2 API. Restarting gives a fresh chain and fresh data.

```powershell
npm run dev
```

The frontend, on `http://localhost:5173` or `http://127.0.0.1:5173`.

**Frontend settings** (`.env.local` in the project root):

```text
VITE_DATA_SOURCE=demo                 # sample = built-in sample data (default); demo = this API
VITE_API_URL=http://127.0.0.1:8788
VITE_AUTH_ENABLED=false
```

## 3. Rules every call follows

- **Base URL:** `http://127.0.0.1:8788/api/v1`. Health check: `GET http://127.0.0.1:8788/health`.
- **CORS:** allowed from `http://localhost:5173` and `http://127.0.0.1:5173` (override with `CORS_ORIGIN`). **No cookies:** use `credentials: 'omit'`, as `src/services/demoApi.js` does.
- **"Signing in" in the demo:** writes need the header **`X-Demo-Account: <id>`** naming the account that acts. The server checks that account's role, and the contract enforces every rule again. Reads need no header.

  | id | role |
  |---|---|
  | `admin` | admin |
  | `org` | approved organisation (Dadu Riverbank Trust) |
  | `org2` | organisation, not yet approved |
  | `donor1`, `donor2`, `donor3` | donors (Ayesha, Bilal, Sana) |
  | `shop`, `transport`, `hospital` | milestone destinations |

- **Money:** always `{ "wei": "4000000000000000000", "avax": "4" }`. Both are **strings**; display `avax`. Never do maths with JavaScript numbers on `wei`.
- **Dates:** ISO 8601 in UTC, for example `"2026-11-28T02:44:44.000Z"`.
- **The simulation label:** every chain record carries `"chain": { "network": "local-simulated", "simulated": true, "note": "…" }`. **The UI must keep showing that this is simulated**, the same as the existing "Sample data" banner. Never present it as real blockchain activity, and never link these hashes to Snowtrace.
- **Errors** always look like this:
  ```json
  { "error": { "code": "ExceedsGoal", "message": "This donation would go past the campaign goal…", "details": ["4500000000000000000"], "source": "contract", "requestId": "…" } }
  ```

  | Status | Meaning | `code` examples |
  |---|---|---|
  | 400 | Bad input | `VALIDATION_FAILED`, `INVALID_JSON` |
  | 401 | No `X-Demo-Account` on a write | `DEMO_ACCOUNT_REQUIRED` |
  | 403 | That account's role can't do this | `FORBIDDEN` |
  | 404 | Unknown campaign, organisation or transaction | `NOT_FOUND` |
  | **422** | **The contract refused.** `source: "contract"`; `message` is plain language and safe to show the user | `ExceedsGoal`, `FundingClosed`, `NotEligibleToVote`, `AlreadyVoted`, `ObjectionWindowOpen`, `ObjectionWindowClosed`, `NoProofPending`, `InsufficientLockedFunds`, `OrganisationNotApproved`, `NotRefundable`, `NothingToClaim`, `EnforcedPause` |

## 4. Endpoints

### Read (no header needed)

| Endpoint | Returns |
|---|---|
| `GET /campaigns?domain=flood&status=active` | `{ data: Campaign[] }` |
| `GET /campaigns/:id` | `{ campaign: Campaign }` |
| `GET /campaigns/:id/donations` | `{ data: LedgerEvent[], total }` (Donated events only) |
| `GET /campaigns/:id/milestones/:index/objections` | `{ objections: Objections }` |
| `GET /organisations` · `GET /organisations/:addressOrAccountId` | `{ data: Org[] }` · `{ organisation: Org }` |
| `GET /ledger?campaignId=&type=&address=&limit=` | `{ data: LedgerEvent[], total, chain }` (newest first) |
| `GET /transactions/:txHash` | `{ txHash, events: LedgerEvent[], chain }` |
| `GET /donors/:addressOrAccountId/donations` | `{ donor, donations: LedgerEvent[], byCampaign: DonorSummary[] }` |
| `GET /demo/accounts` | `{ data: [{ id, label, role, address, balance, organisationStatus }], contract }` |
| `GET /rules` | `{ minObjectionWindowSeconds, freezeThresholdBps, contract }` |

### Write (need `X-Demo-Account`, JSON body)

| Endpoint | Body | Who | Success |
|---|---|---|---|
| `POST /organisations` | `{ name, about?, city?, province? }` | organisation | 201 `{ organisation, transaction }` |
| `POST /admin/organisations/:addressOrId/approve` · `/suspend` | none | admin | 200 `{ organisation, transaction }` |
| `POST /campaigns` | `{ title, description?, domain?, district?, fundingDays, completionDays, objectionWindowSeconds?, milestones: [{ title, description?, amountAvax: "4", destination: "shop" or "0x…" }] }` | approved organisation | 201 `{ campaign, transaction }` |
| `POST /campaigns/:id/donations` | `{ amountAvax: "2.5" }` | any | 201 `{ campaign, transaction }` |
| `POST /campaigns/:id/milestones/current/proof` | `{ label, note?, sha256?: "0x…64 hex" }` | the campaign's organisation | 201 `{ milestone, transaction }` |
| `POST /campaigns/:id/milestones/current/objections` | none | a donor who gave before the proof | 201 `{ objections, transaction }` |
| `POST /campaigns/:id/milestones/current/release` | none | any (after the window) | 200 `{ released, campaign, transaction }` |
| `POST /campaigns/:id/cancel` | none | the campaign's organisation | 200 `{ campaign, transaction }` |
| `POST /campaigns/:id/refunds` | none | a donor | 201 `{ refunded, campaign, transaction }` |
| `POST /demo/advance-time` | `{ seconds: 121 }` | any | Skips the objection window. **Simulated chain only.** |

`transaction` is `{ hash, blockNumber, chain }`. For proof, the browser can send a real file's SHA-256 as `sha256`; the existing `FileFingerprint` component already computes it.

## 5. Response shapes

**Campaign:**

```js
{
  id: 1, title, description, domain: 'flood', district: 'Dadu',
  organisation: { address, name, status: 'approved' },
  status: 'active' | 'completed' | 'refundable',
  refundReason: null | 'cancelled' | 'second_freeze' | 'goal_not_met' | 'completion_deadline_passed',
  money: { goal, donated, locked, released, remainingToGoal, refundPool, refundsClaimed },   // each { wei, avax }
  rules: { objectionWindowSeconds, freezeThresholdBps: 3000, fundingDeadline, completionDeadline },
  currentMilestone: 0 | 1 | … | null,           // null when everything is released
  milestones: [{
    index, title, description, amount: { wei, avax },
    destination: { address, label: 'Ration shop, Dadu' },
    state: 'pending' | 'proof_submitted' | 'frozen' | 'released',
    freezeCount, round,
    proof: null | { hash, submittedAt, label, note },
    objectionWindowEndsAt: null | ISO date,
  }],
  chain: { network: 'local-simulated', simulated: true, … },
}
```

**Objections** (for the voting and threshold UI):

```js
{
  campaignId, milestone, round, state, freezeCount,
  threshold: { bps: 3000, percent: 30, basis: '…' },
  snapshotTotal: { wei, avax },      // donations counted when the proof was submitted
  requiredToFreeze: { wei, avax },   // 30% of the snapshot
  freezeVotes: { wei, avax },        // objections so far, weighted by amount given
  percentOfSnapshot: 25,
  frozen: false, windowOpen: true, windowEndsAt, secondsLeft: 87,
  voters: [{ voter, weight: { wei, avax }, txHash, at }],
}
```

**LedgerEvent:**

```js
{
  type: 'Donated' | 'ProofSubmitted' | 'VoteCast' | 'MilestoneFrozen' | 'MilestoneReleased' | 'CampaignCreated' | 'Refunded' | …,
  campaignId, args: { …event fields, amounts as { wei, avax } },
  txHash, blockNumber, logIndex, at, chain,
}
```

**DonorSummary**, one per campaign:

```js
{
  campaignId, title, youGave, yourShareReleased, yourShareLocked, claimableRefund, campaignStatus,
}
```

Donations are pooled, so a donor's share moves with the campaign in proportion.

## 6. Matching the existing frontend

- **Status names** line up with `src/design/status.js`:
  - milestone `released` → **released**
  - `proof_submitted` → **proof submitted** or **objection open**, depending on `windowOpen`
  - `frozen` → **frozen**
  - campaign `refundable` → **refunded** once the donor has claimed
  - organisation `approved` → **verified**
  - `pending` → **pending**
- **Money stages:** show **donated**, **locked** and **released** separately, as the design system requires. The API never merges them.
- **Already connected:** `src/services/demoApi.js` and `src/services/live/` read campaigns, organisations, transaction, ledger, donation tracker, portals and map data when `VITE_DATA_SOURCE=demo`. `donateToCampaign()` in `src/services/live/index.js` posts donations to the local contract.
- **Not in the demo server:** `authApi` in `src/lib/apiClient.js` calls `/auth/session`, `/auth/login`, `/auth/register` and `/auth/logout`. These belong to the **paused Phase 2 server** (PostgreSQL accounts) and return **404** from the demo server. In the demo, the user's identity is the `X-Demo-Account` header. Keep `VITE_AUTH_ENABLED=false`, or show the demo account picker.
- **Not in the demo backend yet:** auditor workflows, organisation application documents, notifications, supplier advances and delivery codes, and wallet-based API sign-in. Keep those screens on sample data.
- **MetaMask:** `/connect` can connect MetaMask to Avalanche Fuji testnet and show the address, but the demo API still identifies writes with `X-Demo-Account`. No transaction is signed by the browser wallet yet.

## 7. Gotchas

- **The data resets** each time `npm run demo` restarts, because the chain is in memory.
- **Objection windows are real time.** New campaigns use 2 minutes. Use `POST /demo/advance-time` to skip ahead during a demo; never show that button outside demo mode.
- **Only one demo API can use the configured port.** `EADDRINUSE` means it is already running; check `GET http://127.0.0.1:8788/health` before starting another copy.
- **Showing contract refusals:** for `422` responses, display `error.message` (plain language). Use `error.code` for any special handling, for example disabling the "Object" button after `AlreadyVoted`.
