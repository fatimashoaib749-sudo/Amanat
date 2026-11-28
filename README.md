# Amanat · امانت

A charity hub for Pakistan where donations are held by a smart contract, paid step by step directly to the shops, hospitals and schools doing the work, and shown to everyone along the way. Built for BASECAMP 2026 on Avalanche.

> **Status: working demo.** The frontend shows labelled sample data by default, and can switch to the local demo API with `VITE_DATA_SOURCE=demo`. That API runs the real Amanat contract on a local simulated chain; it is not deployed to Fuji and uses no real money. MetaMask can be connected to Avalanche Fuji testnet for donor identity, but it does not sign contract transactions yet. See [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md) for requirements and [docs/HACKATHON_DEMO.md](docs/HACKATHON_DEMO.md) for the local demo backend.

## Run it

```bash
npm install
npm run dev          # frontend on http://localhost:5173
npm run build        # production build in dist/
npm run lint
npm run test:web     # frontend tests
```

Use **Node 24** for server scripts. From the repo root:

```powershell
nvm use 24.16.0
$env:PORT=8788
npm run demo -w @amanat/server   # demo API on http://127.0.0.1:8788
```

The separate Phase 2 API can be started with `npm run server:dev` on port `8787`. Copy `.env.example` and `server/.env.example` only when you need to change a setting; never commit a filled-in `.env` containing real secrets.

## Hackathon demo backend

See [docs/HACKATHON_DEMO.md](docs/HACKATHON_DEMO.md) and [docs/BACKEND_FOR_FRONTEND.md](docs/BACKEND_FOR_FRONTEND.md). The demo API runs the real Amanat contract on a **local simulated chain** with demo accounts; no Avalanche, no real money. The frontend uses it when `.env.local` contains `VITE_DATA_SOURCE=demo` and `VITE_API_URL=http://127.0.0.1:8788`.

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
| Sign-in | `/connect` (connect MetaMask to Avalanche Fuji testnet, or explore with a demo role) |
| Donor portal | `/donor` · `/donor/donations[/:id]` · `/donor/objections` · `/donor/refunds` |
| Organisation portal | `/org` · `/org/campaigns[/:id]` · `/org/campaigns/new` · `/org/profile` |
| Admin portal | `/admin` · `/admin/verification` · `/admin/campaigns` · `/admin/frozen` · `/admin/roles` · `/admin/activity` |
| Auditor portal | `/auditor` · `/auditor/reviews[/:id]` · `/auditor/findings` |
| Design system | `/design` |

Portals are guarded by role: signed-out visitors are sent to `/connect`, and other roles see a refusal with no restricted data. Connecting MetaMask on `/connect` signs the donor in and adds/switches to Avalanche Fuji testnet; the connected address also appears in the portal footer. This is wallet identity only — no transaction is signed yet.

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
    wallet/        MetaMask connect button
  wallet/          MetaMask provider, Fuji chain switching, account state
  config/map.js    map tile provider (OpenFreeMap; swap here)
  content/         FAQ copy
  data/domains.js  causes, icons, Urdu names
  design/status.js the status vocabulary
  layouts/         public and portal shells
  pages/           public/, donor/, org/, admin/, auditor/
  services/        the only data entry point (see below)
  index.css        design tokens, light/dark themes
```

## Data sources

Pages never import sample data directly; they call `src/services/`. `src/services/index.js`, `ledger.js` and `portal.js` are facades that keep the same return shapes in both modes:

- `mock/` — default sample adapter: `data.js` (organisations, campaigns), `ledger.js` (a deterministic simulated event log) and `portal.js`
- `demoApi.js` — typed client for the local demo API at `VITE_API_URL`
- `live/` — demo API adapters for campaigns, ledger, tracker and portals; `donateToCampaign()` posts real donations to the local contract
- `library.js` — reports and CSV exports

Set `VITE_DATA_SOURCE=demo` in `.env.local` to use the demo API; leave it unset or `sample` for built-in sample data. Never present local-chain records as Fuji activity: demo records stay labelled as simulated. `HashChip` links to Snowtrace only for values that are not marked `sample`.

The MetaMask integration is separate from these data adapters. `src/wallet/metamask.js` uses the network facts in `shared/index.js` to request an account and add/switch to Fuji; `WalletProvider` shares that address with the UI. It does not sign or send transactions yet.

## Design

Humanitarian × futuristic hybrid: "the Seal and the Thread". Warm paper and deep ink surfaces, malachite brand colour, turmeric thread for money in motion. Type: Newsreader, Hanken Grotesk, IBM Plex Mono, Gulzar and Noto Nastaliq Urdu (self-hosted via Fontsource). Chart colours per cause were validated for colour-blind separation and contrast in both themes. Every text colour meets WCAG AA in light and dark.

## Still to decide (from PROJECT_CONTEXT.md)

Objection window and freeze threshold (shown as example values), what happens after a freeze, exact refund rules, supplier payment model, delivery code design, AVAX vs stablecoin, single admin vs multisig, backend/database, and whether a destination (shop) portal is needed.

## Before launch

- Have a native speaker review all Urdu text.
- Replace placeholder campaign visuals with genuine, consented photography.
- Confirm the map provider and its boundary presentation are acceptable.
