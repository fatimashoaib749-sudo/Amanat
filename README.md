# Amanat · امانت

A charity hub for Pakistan where donations are held by a smart contract, paid step by step directly to the shops, hospitals and schools doing the work, and shown to everyone along the way. Built for BASECAMP 2026 on Avalanche.

> **Status: frontend complete on sample data; backend in progress** (Phases 0–1 done: setup and the smart contract, tested locally; see [docs/BACKEND_PLAN.md](docs/BACKEND_PLAN.md)). The smart contract, API and file storage are not working yet. Every organisation, campaign, transaction and amount in the app is simulated and labelled as such. See [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md) for the full requirements, architecture and open decisions.

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
npm run lint
npm test             # contract and server tests
npm run server:dev   # API on http://localhost:8787 (GET /health)
```

Requires Node 22+. Copy `.env.example` and `server/.env.example` only when you need to change a setting; never commit a filled-in `.env`.

## Hackathon demo backend

See [docs/HACKATHON_DEMO.md](docs/HACKATHON_DEMO.md). `npm run demo -w @amanat/server` runs the real Amanat contract on a **local simulated chain** with demo accounts; no Avalanche, no real money.

## Repository layout

This repository uses npm workspaces. The frontend lives at the root, and the backend parts sit beside it:

| Folder | What it is |
|---|---|
| `src/`, `public/` | The React + Vite frontend |
| `contracts/` | The Amanat smart contract (Solidity, Hardhat 3). Built and tested locally, not deployed (`npm run contracts:test`) |
| `server/` | The Fastify API: off-chain records, event index, sign-in. It never holds donor funds. |
| `shared/` | Network settings, event names and deployed addresses, used by all three |
| `docs/` | [Backend plan and proposed defaults](docs/BACKEND_PLAN.md), [Fuji wallet setup](docs/FUJI_SETUP.md) |

## What's in the app

| Area | Routes |
|---|---|
| Public site | `/` home · `/campaigns` · `/campaigns/:id` · `/organisations` (directory + network graph) · `/organisations/:id` · `/how-it-works` (lifecycle, objections, refunds, proposed supplier payments) · `/faq` |
| Blockchain experience | `/transparency` (Transparency in Motion) · `/ledger` · `/ledger/tx/:hash` · `/track` (public donation tracker) |
| Records | `/map` (impact map) · `/library` (reports, evidence, audits, CSV exports) |
| Sign-in | `/connect` (wallet connection disabled until the contract is deployed; explore with a demo role) |
| Donor portal | `/donor` · `/donor/donations[/:id]` · `/donor/objections` · `/donor/refunds` |
| Organisation portal | `/org` · `/org/campaigns[/:id]` · `/org/campaigns/new` · `/org/profile` |
| Admin portal | `/admin` · `/admin/verification` · `/admin/campaigns` · `/admin/frozen` · `/admin/roles` · `/admin/activity` |
| Auditor portal | `/auditor` · `/auditor/reviews[/:id]` · `/auditor/findings` |
| Design system | `/design` |

Portals are guarded by role: signed-out visitors are sent to `/connect`, and other roles see a refusal with no restricted data.

## Principles the interface keeps

- **Funds are held by the contract**, never by the team or the organisation; releases go directly to destinations.
- **Stages are never mixed up**: received, locked, allocated, released, spent, evidence submitted, evidence reviewed and audited are shown separately. "Spent" is never derived from a payment.
- **A badge's shape shows who vouches for it**: solid = recorded on chain, dashed = submitted and unchecked, double outline = reviewed by a person.
- **Refunds** come from the contract and cover only money still locked (the Rs 1,000 example: Rs 400 locked can return, Rs 600 already paid cannot automatically).
- **No beneficiary personal data**: families are codes; maps show districts, never homes.
- **Simulated actions say so**: buttons that will become contract calls explain what they would do and that nothing was sent.

## Project structure

```
src/
  auth/            demo session, roles, route guard
  components/
    brand/         logo (Alif Arch), wordmark, pattern rule
    ui/            buttons, status badges, amounts, hashes, timeline, states
    public/        campaign visuals, money bar, donate panel, refund split, hero
    chain/         Sankey flow, weekly chart, cause share, org network, event badge
    app/           portal page parts, simulated actions, file fingerprinting
    map/           MapLibre impact map
  config/map.js    map tile provider (OpenFreeMap; swap here)
  content/         FAQ copy
  data/domains.js  causes, icons, Urdu names
  design/status.js the status vocabulary
  layouts/         public and portal shells
  pages/           public/, donor/, org/, admin/, auditor/
  services/        the only data entry point (see below)
  index.css        design tokens, light/dark themes
```

## Connecting the real contract later

Pages never import sample data directly; they call `src/services/`:

- `index.js` — campaigns, organisations, platform totals
- `ledger.js` — contract events, transactions, tracker, flow data
- `portal.js` — donor, organisation, admin and auditor views
- `library.js` — records and CSV exports
- `mock/` — the sample adapter: `data.js` (organisations, campaigns), `ledger.js` (a deterministic simulated event log whose donations add up exactly to each campaign's raised amount), `portal.js`

To go live, replace the `mock/` reads with ethers.js calls to the deployed contract (events: `CampaignCreated`, `Donated`, `ProofSubmitted`, `VoteCast`, `MilestoneReleased`, `CodeRedeemed`, `Refunded`) and keep the same return shapes. `HashChip` links to Snowtrace automatically once values are no longer marked `sample`.

## Design

Humanitarian × futuristic hybrid: "the Seal and the Thread". Warm paper and deep ink surfaces, malachite brand colour, turmeric thread for money in motion. Type: Newsreader, Hanken Grotesk, IBM Plex Mono, Gulzar and Noto Nastaliq Urdu (self-hosted via Fontsource). Chart colours per cause were validated for colour-blind separation and contrast in both themes. Every text colour meets WCAG AA in light and dark.

## Still to decide (from PROJECT_CONTEXT.md)

Objection window and freeze threshold (shown as example values), what happens after a freeze, exact refund rules, supplier payment model, delivery code design, AVAX vs stablecoin, single admin vs multisig, backend/database, and whether a destination (shop) portal is needed.

## Before launch

- Have a native speaker review all Urdu text.
- Replace placeholder campaign visuals with genuine, consented photography.
- Confirm the map provider and its boundary presentation are acceptable.
