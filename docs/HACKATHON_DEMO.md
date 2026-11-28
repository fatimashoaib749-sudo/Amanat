# Amanat hackathon demo backend

A working backend for the demo, built in the hackathon window (28 November 2026). The frontend now has an opt-in demo mode that calls it.

## Real vs simulated: read this first

| Part | What it is |
|---|---|
| **Smart contract** | **Real.** `contracts/contracts/Amanat.sol`: the same contract covered by the 65 contract tests and implementing every owner-approved rule (F1–F11, G1–G8, Q1–Q8, R1). |
| **Blockchain** | **Simulated, local.** A Hardhat test chain (chain id 31337) running on this computer. Transactions are real executions of the contract, but **not on Avalanche, not public, and the "AVAX" is test currency with no value.** Every API response carrying chain data includes `"chain": { "network": "local-simulated", "simulated": true }`. |
| **Demo wallets** | **Demo accounts.** Hardhat's built-in test accounts, signed for by the local node. No private key appears in the code. Choose one per request with the `X-Demo-Account` header. |
| **MetaMask** | **Optional identity only.** `/connect` can add/switch MetaMask to Avalanche Fuji testnet and show the donor address in the portal footer. It does not sign demo-chain transactions. See [FUJI_SETUP.md](FUJI_SETUP.md). |
| **Database** | **MySQL 8** (database `amanat_demo`) when `MYSQL_URL` is set in `server/.env`; otherwise a JSON file, `server/data/demo-store.json`. It stores organisation and campaign descriptions, milestone titles and proof labels, plus a **copy** of every contract event (`chain_events`, and a `donations` view) so you can browse the data in VS Code. Money and statuses always come from the contract; every copied row is marked `network = 'local-simulated'`. |
| **Avalanche Fuji** | **Not used for the demo contract.** MetaMask connects to Fuji for wallet identity, but the contract is local only. Deploying needs the owner's explicit approval and the test wallets in [FUJI_SETUP.md](FUJI_SETUP.md). |

## MySQL setup (one time)

1. Run `server/data/mysql-setup.sql` once as your MySQL root user. It creates the `amanat_demo` and `amanat_demo_test` databases, and an `amanat_app` user that can use only those two. From VS Code's terminal:

   ```powershell
   & "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe" -u root -p -e "source D:/Repos/Amanat/server/data/mysql-setup.sql"
   ```

2. `server/.env` already has `MYSQL_URL` and `TEST_MYSQL_URL` set to that user. That file and `server/data/` are ignored by git, so the password is never committed. `server/scripts/set-mysql-url.ps1` can rewrite them for a different MySQL user.
3. The tables are created automatically when the backend starts. Starting on a fresh chain clears the previous demo's rows.
4. To browse the data, connect to `amanat_demo` in SQLTools (VS Code) and open the `campaigns`, `milestones`, `organisations`, `proofs` or `chain_events` tables, or the `donations` view.

## Run it

**Terminal 1, the backend.** Use Node 24. It compiles the contract, starts the local chain, deploys the contract and seeds the demo data:

```powershell
nvm use 24.16.0
$env:PORT=8788
npm run demo -w @amanat/server
```

The demo API runs on **http://127.0.0.1:8788**. Port `8787` is reserved for the separate Phase 2 API. CORS allows both `http://localhost:5173` and `http://127.0.0.1:5173`. Ctrl+C stops the API and chain. Restarting gives a fresh chain and fresh demo data.

**Terminal 2 (optional): the scripted walkthrough** of the donation-to-milestone story:

```powershell
npm run demo:walkthrough -w @amanat/server
```

**Terminal 3, the frontend:**

```powershell
npm run dev
```

The frontend shows sample data by default. To call this API, put this in root `.env.local` and restart Vite:

```text
VITE_DATA_SOURCE=demo
VITE_API_URL=http://127.0.0.1:8788
VITE_AUTH_ENABLED=false
```

With demo mode on, campaign pages can post donations to the local contract, and the donor dashboard, ledger, tracker and transparency pages read from this API. The local chain stays clearly labelled as simulated.

**Tests:**

```powershell
npm run test:demo -w @amanat/server
```

These are the 10 end-to-end API tests on a fresh local chain (they use MySQL when `TEST_MYSQL_URL` is set).

```powershell
npm run contracts:test
```

These are the 65 contract tests.

## Demo accounts

| `X-Demo-Account` | Role |
|---|---|
| `admin` | Amanat admin: approves and suspends organisations |
| `org` | Dadu Riverbank Trust (approved) |
| `org2` | Quetta Women Welfare (registered, **not yet approved**) |
| `donor1`, `donor2`, `donor3` | Ayesha, Bilal, Sana |
| `shop`, `transport`, `hospital` | Milestone destinations, paid directly by the contract |

### Seeded data

- **Campaign 1, "Flood relief, Dadu (demo)":** 5.5 of 10 AVAX raised. Ready for a live donation, proof, objection and release.
- **Campaign 2, "Ramadan ration packs (demo)":** fully funded. Milestone 1's proof is under objection with a 30-minute window, so freezing can be shown live.

## API (base `http://127.0.0.1:8788/api/v1`)

Write requests need an `X-Demo-Account` header. The server checks that the account has the right role, and the contract enforces every rule again. A request the contract refuses returns **422** with the contract's error name, for example `ExceedsGoal`, `NotEligibleToVote` or `ObjectionWindowOpen`, and a plain-language message.

| # | Feature | Endpoint | Account |
|---|---|---|---|
| 1 | Register organisation | `POST /organisations` `{ name, about?, city?, province? }` | organisation |
| 1 | Approve or suspend | `POST /admin/organisations/:address-or-account/approve` · `/suspend` | admin |
| 1 | List or view | `GET /organisations` · `GET /organisations/:address-or-account` | anyone |
| 2, 4 | Create campaign with milestones | `POST /campaigns` `{ title, description?, domain?, district?, fundingDays, completionDays, objectionWindowSeconds?, milestones: [{ title, amountAvax, destination }] }` | approved organisation |
| 2, 4 | List or view campaigns | `GET /campaigns?domain=&status=` · `GET /campaigns/:id` | anyone |
| 3 | Donate | `POST /campaigns/:id/donations` `{ amountAvax }` | any account |
| 3 | Campaign donations | `GET /campaigns/:id/donations` | anyone |
| 5 | Submit proof for the current milestone | `POST /campaigns/:id/milestones/current/proof` `{ label, sha256?, note? }` | the campaign's organisation |
| 6 | Object (vote to freeze) | `POST /campaigns/:id/milestones/current/objections` | a donor who gave before the proof |
| 7 | Objection tally and threshold | `GET /campaigns/:id/milestones/:index/objections` | anyone |
| 8 | Release the current milestone | `POST /campaigns/:id/milestones/current/release` | any account (pays only the fixed destination) |
| 8 | Cancel (before any release) | `POST /campaigns/:id/cancel` | the campaign's organisation |
| 8 | Claim a refund | `POST /campaigns/:id/refunds` | a donor |
| 9 | Public ledger | `GET /ledger?campaignId=&type=&address=&limit=` | anyone |
| 9 | One transaction | `GET /transactions/:hash` | anyone |
| 9 | A donor's tracking | `GET /donors/:address-or-account/donations` | anyone |
| — | Demo accounts and balances | `GET /demo/accounts` | anyone |
| — | Skip time (simulated chain only) | `POST /demo/advance-time` `{ seconds }` | anyone |
| — | Rules in force | `GET /rules` · `GET /health` | anyone |

**Each campaign shows its money separately:** `donated`, `locked`, `released`, `remainingToGoal`, `refundPool` and `refundsClaimed`. These are never merged.

**The objection tally shows:**
- the snapshot total and the 30% threshold
- the amount needed to freeze, and the votes so far
- whether the window is open, and the seconds left

These are computed exactly as the contract computes them.

## Business rules (all enforced by the contract)

- **Donations:**
  - A donation that would pass the goal is refused, and the exact remainder is reported.
  - Donations stop at the funding deadline, or when the organisation is suspended.
- **Proof:** accepted only once the milestone's full amount is locked (R1).
- **Objections:**
  - Only donors who gave before the proof can object.
  - Each vote weighs as much as the donor gave.
  - A milestone freezes at 30% of the campaign's donations at proof time.
- **Release:** only after the objection window, in order, straight to the fixed destination.
- **Freezes:** a first freeze allows one new proof; a second freeze of the same milestone makes the campaign refundable.
- **Refunds:** each donor gets their share of the money still locked, never money already paid out (the Rs 1,000 example: Rs 400 refundable, Rs 600 not).

## Limitations (deliberate for the hackathon)

- The chain is local and simulated, so nothing is on Avalanche or Snowtrace yet. Deploying to Fuji needs the owner's approval.
- Sign-in is a demo-account header, not real wallet sign-in. Anyone who can reach the API can act as any demo account, so **run it only on your own machine**.
- MySQL holds only off-chain text and a read-only copy of events; the contract on the local chain is the source of truth. Restarting the chain resets the demo, MySQL rows included.
- Proof files aren't uploaded: only their fingerprint is stored (send the file's SHA-256, or a label that gets hashed).
- Not included: auditor workflows, supplier advances and delivery codes, notifications, analytics, production security.
- The frontend calls this API only when `VITE_DATA_SOURCE=demo`; sample mode remains the default.
- MetaMask on Fuji is for wallet identity only; no Fuji contract transaction is sent from the frontend yet.
- The fuller Phase 2 backend (PostgreSQL, sign-in, sessions, roles; [PHASE2_DESIGN.md](PHASE2_DESIGN.md)) is **paused**. Its code is in the working tree, uncommitted and unchanged except for a test-harness fix, and only partly tested.

## Code

All in `server/`:
- [src/mvp/chain.js](../server/src/mvp/chain.js): connection, demo accounts, deploy, send, errors
- [src/mvp/service.js](../server/src/mvp/service.js): shaping contract state, the tally, history
- [src/mvp/routes.js](../server/src/mvp/routes.js): the API
- [src/mvp/seed.js](../server/src/mvp/seed.js): demo data
- [src/mvp/app.js](../server/src/mvp/app.js): wiring
- [scripts/demo.js](../server/scripts/demo.js): the one-command start
- [scripts/walkthrough.js](../server/scripts/walkthrough.js): the scripted demo
- [test-demo/](../server/test-demo/demo.test.js): the end-to-end tests

Frontend wiring:
- [src/services/demoApi.js](../src/services/demoApi.js): typed API client
- [src/services/live/](../src/services/live/): campaign, ledger and portal adapters
- [src/components/public/DonatePanel.jsx](../src/components/public/DonatePanel.jsx): donation form
- [src/wallet/metamask.js](../src/wallet/metamask.js): Fuji network detection and account access
- [src/components/wallet/MetaMaskConnect.jsx](../src/components/wallet/MetaMaskConnect.jsx): connect UI
