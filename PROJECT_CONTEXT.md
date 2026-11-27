# PROJECT_CONTEXT.md: Amanat (Blockchain Charity Hub)

> Handover document for Claude Code. It summarizes every product, architecture and design discussion about this project so far. **No code has been written yet.** Everything below is a requirement, a design idea, or an open question, not an existing implementation.

---

## 0. How to read this document

Every feature and decision carries one of these status labels:

| Label | Meaning |
|---|---|
| **[AGREED]** | The project owner explicitly chose or confirmed this. Treat it as a requirement. |
| **[RECOMMENDED]** | Proposed during planning and used as the working plan, but the owner has not explicitly confirmed it. Follow it unless told otherwise, and flag it if a conflict comes up. |
| **[DISCUSSED]** | Raised only as a possibility or idea. Do **not** build it unless asked. |
| **[NEEDS DECISION]** | Open. Ask the project owner before implementing. |

**Development status of everything below: NOT YET DEVELOPED.** There is no repository, contract, or frontend yet. Code snippets in this document are illustrative sketches from planning, not existing code.

Where the owner's wording and the recommended design differ, both are recorded (see Section 14).

---

## 1. Project overview and objectives

### 1.1 Context
- **Event:** BASECAMP 2026, "GIKI's Largest Blockchain Hackathon," organized by **AVAX Team1 (Avalanche community) × GDGoC GIKI**.
- **Dates:** 27–28 November 2026, Incubation Center, GIKI, from 6:00 PM on 27 Nov.
- **Event timeline:**
  - Day 1 (27 Nov): blockchain workshop, Anti-Gravity credits distribution, **theme reveal**, dinner.
  - Day 2 (28 Nov): **project submission**, closing ceremony, swag distribution.
  - Within a week after: project evaluation, winner announcement.
- **Prizes:** $1,000 USD prize pool; top projects eligible for up to $10,000 in funding.
- This is the team's **first hackathon**. The goal is to win.
- **The official theme was revealed on Day 1 but has NOT been shared in planning yet.** See Section 14.

### 1.2 The idea
**Amanat** (working name; means "trust") is a **charity hub for Pakistan**. Many registered charity organizations run campaigns across different charity domains. Donors give through the blockchain, and every movement of money is recorded and visible, so donors can see **where their money is going and where it reached**.

**Key differentiator [RECOMMENDED]:** Amanat doesn't only **show** where money goes; it **controls** where money goes. Donations are locked in a smart contract and released step by step (milestones), with proof, directly to the destination (shop, hospital, school), ideally only after delivery is confirmed.

**Pitch line [RECOMMENDED]:** "We don't ask anyone to trust us. The code holds the money, and the blockchain shows the truth."
**Alternative closing line:** "With Amanat, charity runs on proof, not just trust."

### 1.3 Problems it solves
1. Donors don't know whether their donation reaches anyone, so many give less or only to famous charities.
2. Small, honest charities can't attract donations because nobody has heard of them ("proof replaces fame").
3. Honest charities face rumours of misusing money.
4. Overseas Pakistanis find international transfers slow and expensive.

### 1.4 Objectives
- Build a working demo for the hackathon that clearly shows: donate → funds locked → proof → release to destination → donor sees the full journey.
- Build on **Avalanche** (the sponsor's chain).
- Keep the scope small enough to **fully work** by the Day 2 submission. A small working project beats a big broken one.

---

## 2. Original project requirements (as stated by the project owner)

These come from the owner's own descriptions and are **[AGREED]**:

1. Build a **blockchain charity tracker**.
2. It contains **different charity domains** (flood relief explicitly named; others to be chosen, see Section 8.3).
3. It is a **hub**: registered organizations (example: Edhi) are on the platform. *(The owner asked whether to instead become a charity company that takes sponsorships; the recommendation was to stay a hub and use "we run the first campaigns ourselves with sponsors" only as a launch strategy. The owner continued with the hub model.)*
4. **Three parties:** **Donor → Organization → Destination** (where the donation is needed and used).
5. Many users donate (example: 100 people) **through the blockchain**.
6. The donation is **tracked**: the user can figure out **where the donation went and where it reached**.
7. Organizations must also get a **benefit** from using the platform and a reason to **trust** it (see Section 4.2).
8. A **refund mechanism** must exist for cases where an organization's reported spending is wrong (Rs 1,000 example, Section 6).
9. Suppliers must be **paid in a way that works in reality**. The owner pointed out that suppliers don't usually deliver first and wait to be paid (Section 7).

---

## 3. Blockchain architecture and how the system works

### 3.1 Core concepts (for reference)
- **Blockchain:** a shared ledger copied across many computers. Each block stores the **hash (fingerprint)** of the previous block, so changing old data breaks the chain and is detectable.
- **Transaction:** any action that **changes** state (donate, create campaign, upload proof hash, vote, release funds). It's recorded permanently, costs a small gas fee, and has a unique transaction hash. **Reading** data is free and isn't a transaction.
- **Smart contract:** a program deployed on the blockchain with **its own address**. It can hold funds and moves them only according to its code. Once deployed, its rules can't be changed by anyone, including the team.
- **Events:** log entries the contract emits ("diary"). The frontend reads them to build timelines.
- **Hash on chain, file off chain:** large files (receipt photos) are stored off-chain; only their hash goes on chain, so a swapped file is detectable.
- **Limit:** the blockchain can only track money **while it stays on chain**. Once converted to cash, it can't be seen. This is why money must go **directly to destinations**, never as cash to the organization.
- **Irreversibility:** once funds are sent on chain, they **cannot be reversed**. The design must avoid sending money before it is earned.

### 3.2 Components [RECOMMENDED]

```
             ┌──────────────────────────────┐
             │  Website (frontend)          │
             │  campaigns, donate, timeline │
             └───┬───────────────▲──────┬───┘
   sign & send   │               │      │ receipt photo
                 ▼               │      ▼
     ┌──────────────┐   reads    │   ┌──────────────────────┐
     │ Core wallet  │   events   │   │ File storage (IPFS)  │
     └──────┬───────┘            │   └──────────┬───────────┘
            │ transaction        │              │ hash only
            ▼                    │              ▼
     ┌──────────────────────────────────────────────────┐
     │ Smart contract (Solidity, Avalanche Fuji)        │
     │ locks money, enforces rules, emits events        │
     └───────────────────────┬──────────────────────────┘
                             │ pays after proof / delivery
                             ▼
     ┌──────────────────────────────────────────────────┐
     │ Destination: shop / hospital / school wallet     │
     └──────────────────────────────────────────────────┘
```

1. **Website (frontend):** what users see and click.
2. **Wallet (Core wallet; MetaMask also works):** users sign every state-changing action.
3. **Smart contract:** holds locked funds, stores campaigns and milestones, enforces release rules, emits events.
4. **File storage (IPFS via Pinata):** receipt and delivery photos; only hashes go on chain.

### 3.3 Fund custody principle
- **[RECOMMENDED, strongly]** All donations are pooled in the **smart contract's own address**: **not the team's wallet, not the organization's wallet**.
- The organization **manages and proves** but **never holds the cash**.
- The contract pays the **destination** directly.
- ⚠️ This differs from the owner's original wording; see Section 14, item 1.

### 3.4 Network and fees
- Build and demo on the **Avalanche Fuji testnet** with free test AVAX from the faucet. No real money is needed.
- Pitch point: Avalanche is fast with low fees, so more of each donation reaches people.
- Demo point: show transactions on the **Snowtrace** block explorer to prove they're public and permanent.

---

## 4. User roles and permissions

| Role | Who | Can do | Cannot do | Status |
|---|---|---|---|---|
| **Donor** | Individuals, overseas Pakistanis, companies/sponsors | Browse campaigns, donate, track own donations, view public trail, vote to freeze (if donor of that campaign), claim refund | Move locked funds; vote on campaigns they didn't donate to; vote twice | [AGREED] donate and track; [RECOMMENDED] vote and refund |
| **Organization (charity/NGO)** | Registered charities (e.g. Edhi, small local NGOs) | Register; create campaigns (domain, goal, milestones, destination wallets); upload proof; request milestone release; post updates | Withdraw locked funds freely; receive cash directly (recommended design) | [AGREED] registered orgs + campaigns; rest [RECOMMENDED] |
| **Destination** | Ration shop, hospital, school, supplier, transport company; the family as the final beneficiary | Receive payments from the contract; confirm delivery (e.g. enter a family code) | Receive money without the release rules being met | [AGREED] as a party; mechanics [RECOMMENDED] |
| **Beneficiary family** | End recipients | Show a code at the shop to collect help | Be identified on chain (no PII) | [RECOMMENDED] |
| **Admin / verifier (our team)** | Platform team | Approve/verify organizations, give verified badge, flag fake campaigns, review frozen cases | Hold or move donor funds | [RECOMMENDED] |
| **Public** | Anyone, no login | View the live money trail, campaigns, impact | Change anything | [RECOMMENDED] |

### 4.1 Benefits for donors
See exactly where money went; freeze if something looks wrong; refunds of locked funds; low fees (works from abroad).

### 4.2 Why organizations should use and trust the platform [RECOMMENDED pitch reasoning]
1. **More donations** because donors can see proof.
2. **Reach overseas Pakistanis** (fast, low-fee cross-border giving).
3. **Protection from false accusations**: a public, permanent record.
4. **Free automatic reports** for donors, auditors and government.
5. **Corporate CSR sponsorships**: companies want proof of impact.
6. **Small honest NGOs can compete with famous ones**: trust from proof instead of fame. (Example: an imaginary small "Multan Food Bank" that is honest but unknown can show a verified record and trust score.)

Why trust the platform: the team never holds the money; records can't be changed, even by the team; the contract code is public and verified on Snowtrace; fees are low.

Go-to-market note: big orgs like Edhi may not need the platform at first. The best first users are **small and medium honest charities with no reputation yet**.

### 4.3 Benefits for destinations
Paid directly and quickly; payment for their order is visibly locked and guaranteed (see Section 7).

### 4.4 Benefits for us (platform)
**[DISCUSSED]** Business model ideas: small optional fee, CSR impact reports for companies, grants and funding. **[NEEDS DECISION]** which, if any.

---

## 5. Donation and fund distribution workflows

### 5.1 End-to-end journey of one donation [RECOMMENDED]
1. **Organization joins.** It registers, and the admin verifies it and gives a verified badge.
2. **Campaign is created.** It has a domain, goal, milestones, amount per milestone, and a destination wallet per milestone. Recorded on chain.
3. **Donors give.** They browse the hub, pick a campaign, and donate via wallet. Transaction recorded.
4. **Money is locked.** Donations are pooled in the smart contract.
5. **Work is done and proof uploaded.** The receipt or photo goes to IPFS, and its hash is submitted to the contract.
6. **Objection period.** Donors can vote to freeze if the proof looks fake (Section 5.3).
7. **Release to destination.** If not frozen, the contract pays the destination directly.
8. **Help reaches the family.** The family shows a code at the shop; the shop enters it; recorded.
9. **Donor tracks everything.** The frontend reads events and shows a timeline: given → locked → released → reached. Verifiable on Snowtrace.

### 5.2 Example flow (from planning)
Ali donates 10 AVAX to "Flood relief Dadu":
- Ali's wallet → contract: 10 AVAX locked. Event: "Ali gave 10 AVAX to Campaign #1."
- Step 1 (buy ration) proof uploaded → contract → ration shop wallet: 4 AVAX. Event includes the receipt hash.
- Family #102 collects ration with a code. Event recorded.
- Step 2 (delivery/transport) proof → contract → transport wallet: 6 AVAX.
- Ali's timeline shows the full path.

### 5.3 Donor freeze voting [RECOMMENDED design; numbers are examples]
- After proof is submitted, an **objection period** starts: **48 hours** in real use, **~2 minutes for the live demo**.
- Only **donors of that campaign** can vote; **one vote per wallet**; only **within the objection period**. Each vote is a transaction.
- **Vote weight = amount donated** (prevents fake-wallet manipulation).
- After the period: if freeze votes are **below the threshold (example: 30% of donated amount)**, the milestone is released; otherwise funds **stay locked**.
- After a freeze, options discussed: (1) the charity uploads better proof and a new vote is held; (2) an admin/verifier reviews; (3) a refund to donors. For the hackathon, option 1 or 3 was considered enough. **[NEEDS DECISION]** which.
- The 30% threshold and timer lengths are **[NEEDS DECISION]** ("you choose").

**Critical limitation (owner raised it):** a freeze **cannot reverse money already sent**. It only protects funds still locked. Hence pay-after-delivery (Section 7).

### 5.4 Domain-specific release behaviour [DISCUSSED]
- Disaster "emergency mode": first ~30% released quickly, the rest with proof.
- Building projects: milestones like foundation → walls → roof → done, with photos.
- Education and orphan sponsorship: recurring monthly payments to the school; stop if the student leaves.
- Medical: pay the hospital directly after it confirms the bill.

### 5.5 Smart contract functions (planning sketch) [RECOMMENDED]

| Function | Caller | Rule |
|---|---|---|
| `registerOrg()` / `approveOrg()` | Charity / admin | Only approved orgs can create campaigns |
| `createCampaign()` | Charity | Domain, goal, milestones, amount per step, destination wallet per step |
| `donate()` | Donor | Funds locked; donor amount recorded (for voting weight and refunds) |
| `submitProof()` | Charity | Stores receipt hash for a step; starts objection timer |
| `voteToFreeze()` | Donor | Donor-only, one vote per wallet, within timer; weight = amount donated |
| `releaseMilestone()` | Anyone, after timer | Pays the step's destination only if proof exists and freeze votes < threshold |
| `redeemCode()` | Shop | Valid, unused family code pays the shop for one delivery |
| `refund()` | Donor | Returns donor's share of locked funds if frozen or cancelled |
| `getCampaign()` | Anyone | Free read |

**Events:** `Donated`, `ProofSubmitted`, `VoteCast`, `MilestoneReleased`, `CodeRedeemed`, `Refunded`.

Illustrative sketch from planning (not final code):
```solidity
function donate(uint campaignId) public payable {
    campaigns[campaignId].balance += msg.value;
}

function voteToFreeze(uint campaignId, uint step) public {
    require(donated[campaignId][msg.sender] > 0, "Not a donor");
    require(!hasVoted[campaignId][step][msg.sender], "Already voted");
    require(block.timestamp < proofTime[campaignId][step] + 48 hours, "Voting closed");
    hasVoted[campaignId][step][msg.sender] = true;
    freezeVotes[campaignId][step] += donated[campaignId][msg.sender];
}

function releaseMilestone(uint campaignId, uint step) public {
    require(proofUploaded[campaignId][step], "No proof yet");
    require(block.timestamp >= proofTime[campaignId][step] + 48 hours, "Wait for voting to end");
    require(freezeVotes[campaignId][step] * 100 < totalDonated[campaignId] * 30, "Frozen by donors");
    payable(destination[campaignId][step]).transfer(amountForStep[campaignId][step]);
}
```

---

## 6. Refund mechanism and the Rs 1,000 example

### 6.1 Principle [RECOMMENDED, strongly]
**Refunds come from the smart contract, never from the team's wallet.** "Our team's wallet never holds donor money, not even for refunds."

### 6.2 The Rs 1,000 example (owner's scenario)
User 1 donates **Rs 1,000**. The organization reports **Rs 600 used so far**. The donor realizes it's wrong and freezes.
*(The owner's original question assumed the money would be recovered "by law" and refunded "through our wallet." The recommendation was to handle it as below. See Section 14, item 1.)*

| Money | Where it is | What happens |
|---|---|---|
| **Not yet spent (Rs 400)** | Locked in the smart contract | Donor clicks Refund; the contract returns their share **automatically**. No law, no waiting, not via the team wallet. |
| **Already sent (Rs 600)** | In the destination's wallet | **Can't be reversed on chain.** Only recoverable via the supplier security deposit (if implemented) or legal action outside the app. |
| **Recovered through legal action** | Should be put back into the contract's refund pool | Donors claim it **from the contract**, not from the team wallet, so it stays transparent. |

- In the recommended design, the Rs 600 should never have been with the organization; it would have gone to the shop only after delivery was confirmed.
- **Fair shares:** with many donors, each gets back the same proportion they contributed (10% of the total donated → 10% of what remains).
- **Honest limit:** don't promise that already-sent money will come back. Legal recovery is slow and not guaranteed; the team is not a court. Prevention matters more than recovery.

### 6.3 Refund triggers
- Campaign frozen by donor vote: [RECOMMENDED]
- Campaign cancelled or failed: [RECOMMENDED]
- Exact rules (timing, who can trigger, claim vs automatic push) are [NEEDS DECISION].

---

## 7. Supplier payment arrangements

### 7.1 The owner's concern [AGREED as a real constraint]
Suppliers generally won't deliver goods first and wait to be confirmed and paid. The payment design must account for this.

### 7.2 Options discussed (none finalized) [NEEDS DECISION]

| Option | Description | Status |
|---|---|---|
| **Pay after delivery (pay-per-confirmed-delivery)** | Shop is paid only when a delivery is confirmed (family code redeemed). Fake receipts don't matter because no delivery means no payment. Originally recommended as the strongest design. | [RECOMMENDED], but challenged by the owner's concern |
| **Locked and visible guarantee** | The supplier can see on chain that payment for their order is already locked and reserved for them. "Guaranteed payment on delivery," better than normal credit (udhaar). | [DISCUSSED] as the main answer to the concern |
| **Split payment** | e.g. **30% advance** at order, **70%** on confirmed delivery (an earlier message also mentioned 20/80). Limits risk to the advance. | [DISCUSSED] (percentages undecided) |
| **Instant per-delivery payment** | For ration shops: family code entered → shop paid within seconds, bag by bag. | [DISCUSSED] |
| **Tiered trust** | New suppliers get small advances; suppliers with a good record get bigger advances; suppliers with a locked deposit can get most money upfront. | [DISCUSSED] |
| **Supplier security deposit** | Supplier locks a deposit to join; if they cheat, the contract takes it and adds it to the donor refund pool, with no court needed. | [DISCUSSED] (future feature) |

**Judge answer prepared:** "Suppliers don't have to trust us. They can see on the blockchain that their payment is already locked and guaranteed. They get an advance to start, and the rest is released automatically the moment delivery is confirmed."

---

## 8. Campaign and organisation functionality

### 8.1 Organization
- Registration and verification by admin: [RECOMMENDED]
- Verified badge: [RECOMMENDED]
- Trust score (e.g. "98% of milestones completed with proof"), built from proven work: [DISCUSSED / Extra]
- Post progress updates ("200 bags delivered today"): [RECOMMENDED / Good-to-have]
- Penalties for cheating (trust score drop, ban, permanent public record): [DISCUSSED]

### 8.2 Campaign
- Fields: title, domain, goal amount, milestones (description + amount per step), destination wallet per step: [RECOMMENDED]
- Proof upload per milestone (receipt/photo → IPFS, hash on chain): [RECOMMENDED]
- Request release per milestone: [RECOMMENDED]
- Domain filters for browsing: [RECOMMENDED]

### 8.3 Charity domains

| Domain | Example | Special rule discussed | Status |
|---|---|---|---|
| Flood / disaster relief | 500 ration bags for flood victims in Dadu | Emergency mode (fast partial release) | [AGREED] domain (named by owner); rule [DISCUSSED] |
| Zakat | Support for eligible families | Kept separate; only to verified eligible families; zakat calculator | [DISCUSSED] |
| Qarz-e-Hasna | Interest-free loan for a tailor/cart | Repayments tracked and reused for the next person; considered the most original | [DISCUSSED] |
| Medical | Surgery bill | Paid directly to hospital after it confirms the bill | [DISCUSSED] |
| Education | One year of school fees | Monthly to school; stops if student leaves | [DISCUSSED] |
| Orphan sponsorship | Monthly child support | Recurring; updates without name/face | [DISCUSSED] |
| Food / Ramadan ration | Ration packs | Family code at shop; shop paid per code | [DISCUSSED] |
| Qurbani | Share of an animal | Proof qurbani done and meat distributed | [DISCUSSED] |
| Building projects | Hand pump, school, masjid | Construction milestones with photos | [DISCUSSED] |
| Clean water | Hand pumps, filters | n/a | [DISCUSSED] |
| Sadaqah | General | No special rules | [DISCUSSED] |

- Recommended demo set: **Flood relief, Zakat, Qarz-e-Hasna** (one emergency, one religious, one original), with "more can be added easily." [NEEDS DECISION]
- Advice: show about 3 domains with depth rather than many shallowly.

### 8.4 Delivery codes [RECOMMENDED]
- Beneficiary families get a code (e.g. "Family #102"), shown at the shop to collect help.
- The shop enters the code; the contract checks it's valid and unused, records delivery, and pays the shop (pay-per-delivery design).
- How codes are generated, distributed, and protected from misuse: **[NEEDS DECISION]**.

---

## 9. Admin and auditor functionality

- **Admin (our team):** approve/verify organizations, verified badge, flag fake campaigns, review frozen cases. [RECOMMENDED]
- **Admin never holds or moves donor funds.** [RECOMMENDED, strongly]
- **Auditor / independent verifier:** discussed only as "admin/verifier review" after a freeze, and by reference to competitor Alice (UK), where an independent third party validates outcomes. A separate auditor role is **[NEEDS DECISION]**.
- How admin powers are enforced on chain (single admin wallet, multisig, etc.): **[NEEDS DECISION]**.

---

## 10. Dashboards and frontend requirements

### 10.1 Donor-facing [AGREED core: donate + see where money went]
| Screen | Content | Priority |
|---|---|---|
| Campaign browse | List with domain filters, verified badges | Must |
| Campaign page | Goal, raised, milestones, proofs, donate button | Must |
| Donate | Wallet connection and AVAX payment | Must |
| Track my money / donor timeline | given → locked → released → reached, per donation | Must |
| Donation history | All my donations | Good |
| Vote to freeze | During objection period | Good |
| Refund claim | When frozen or cancelled | Good |
| Zakat calculator, PKR price display, QR donate, monthly giving, anonymous donation, NFT thank-you badge | n/a | Extra / [DISCUSSED] |

### 10.2 Organization dashboard [RECOMMENDED]
Create campaign; set milestones and destination wallets; upload proof; request release; post updates; (extra) trust score.

### 10.3 Destination / shop interface [RECOMMENDED]
Receive payments; enter family delivery codes; confirm delivery.

### 10.4 Admin panel [RECOMMENDED]
Approve organizations; verified badge; flag campaigns; review frozen cases.

### 10.5 Public pages (no login) [RECOMMENDED]
- **Live money trail:** every donation and payment in real time. Must.
- **Impact dashboard:** e.g. families helped, total tracked. Good.
- **Map** of where help reached. Extra.
- Links to Snowtrace for each transaction.

### 10.6 Frontend notes
- Read on-chain **events** to build timelines (reads are free).
- Show amounts in **PKR alongside AVAX** so ordinary users understand: [DISCUSSED]
- Clean, simple design matters for judging.

---

## 11. Database and backend requirements (discussed so far)

Very little was discussed beyond on-chain storage. What exists:

- **On-chain (smart contract) [RECOMMENDED]:** campaigns, milestones, amounts, destination wallets, donor amounts, votes, proof hashes, release status, delivery code redemption, events.
- **Off-chain file storage [RECOMMENDED]:** IPFS via Pinata for receipts and delivery photos; only hashes on chain.
- **Frontend reads events** directly via ethers.js. No separate backend server was discussed.

**[NEEDS DECISION]** (not discussed):
- Whether a traditional database/backend is needed (e.g. for org registration documents, campaign descriptions and images, beneficiary code management, search, caching events).
- Where non-public organization verification data lives.
- Authentication beyond wallet connection.

**Privacy constraint [RECOMMENDED, strongly]:** never put beneficiaries' names, CNICs, or face photos on chain (it's public forever). Use codes like "Family #102."

---

## 12. Technical decisions made so far

| Decision | Detail | Status |
|---|---|---|
| Blockchain | **Avalanche** (sponsor is AVAX Team1; judges expect it) | [AGREED by context; strongly recommended] |
| Network | **Fuji testnet**, free test AVAX from faucet | [RECOMMENDED] |
| Currency | AVAX (test); stablecoin/PKR display undecided | [RECOMMENDED] / [NEEDS DECISION] |
| Contract language | **Solidity** | [RECOMMENDED] |
| Contract dev/test | **Remix** (browser), deploy to Fuji | [RECOMMENDED] |
| Wallet | **Core wallet** (MetaMask also works) | [RECOMMENDED] |
| Frontend | **React or Next.js** (not chosen between them) | [RECOMMENDED] / [NEEDS DECISION] |
| Chain connection | **ethers.js** | [RECOMMENDED] |
| File storage | **IPFS via Pinata** | [RECOMMENDED] |
| Explorer | **Snowtrace** (for demo/verification) | [RECOMMENDED] |
| AI coding help | Google Antigravity credits given at the event | [DISCUSSED] |
| Fund custody | Smart contract only; never team or org wallet | [RECOMMENDED, strongly] |
| Objection timer | 48h real / ~2 min demo | [RECOMMENDED]; exact values [NEEDS DECISION] |
| Freeze threshold | 30% of donated amount (example) | [NEEDS DECISION] |
| Vote weight | By amount donated | [RECOMMENDED] |
| Platform model | Hub, not a charity company | [AGREED in practice] |
| Name | "Amanat" | [NEEDS DECISION] (suggested, not confirmed) |

---

## 13. Features planned for later development

### 13.1 Priority tiers [RECOMMENDED]
**Must (build first, make fully work):**
- Browse campaigns with domain filters
- Donate via wallet
- Track my money (donor timeline)
- Create campaign with milestones and destination wallets
- Upload proof (IPFS + hash)
- Request/execute milestone release
- Public live money trail

**Good (after Must works end to end):**
- Delivery codes at shop (pay per delivery)
- Donor vote to freeze
- Refund
- Admin approval of charities / verified badge
- Impact dashboard
- Organization progress updates

**Extra / Future plans slide [DISCUSSED]:**
- Trust score, zakat calculator, NFT donation badge, PKR prices, QR donate, monthly/recurring giving, anonymous donation, map, supplier security deposit, emergency mode, Qarz-e-Hasna repayment loop, adding more domains beyond the demo set.

### 13.2 Build order [RECOMMENDED]
1. Setup: Core wallet on Fuji for every member, faucet AVAX, repo.
2. Contract core: `createCampaign`, `donate`, `submitProof`, `releaseMilestone`, events. Test in Remix, deploy to Fuji.
3. Website core: campaign list, campaign page, donate.
4. Connect: ethers.js reads events → donor timeline and live trail.
5. Proof upload: IPFS (Pinata) → hash to contract.
6. Good features: delivery codes → vote to freeze → refund.
7. Polish: design; seed 3 demo campaigns.
8. Rehearse the demo twice; record a backup video in case the network fails.

### 13.3 Team split [RECOMMENDED; team size unknown]
- Person 1: smart contract
- Person 2: website pages and design
- Person 3: wallet/contract connection (ethers.js) + IPFS
- Person 4: pitch, slides, demo script, backup video

### 13.4 Demo script (~2 min) [RECOMMENDED]
1. Story: "In 2022, people donated for floods but never knew where their money went."
2. Donate live to the Dadu flood campaign.
3. Show funds locked in the contract on Snowtrace.
4. Charity uploads a receipt; two donor wallets vote to freeze; show payment blocked.
5. Second step: family code redeemed at shop; shop paid.
6. Donor timeline: given → locked → released → reached.
7. Close with the pitch line.

---

## 14. Unresolved questions and decisions

1. **⚠️ Fund flow conflict:** The owner described "users donate to **us**, we give it in **bulk** to the organization," and asked whether refunds go "through **our** wallet." The recommended design is that funds go only to the **smart contract**, are released step by step to **destinations** (not in bulk to the org), and refunds come from the contract. **The owner hasn't explicitly confirmed the recommended version.** Confirm before implementing the contract.
2. **Hackathon theme** revealed on Day 1: unknown. Does Amanat need adjusting?
3. **Submission time** on 28 Nov: unknown.
4. **Team size and roles.**
5. **Final name** (Amanat or other).
6. **Which domains** in the demo (suggested: Flood, Zakat, Qarz-e-Hasna).
7. **Supplier payment model:** pay-after-delivery vs advance split (30/70? 20/80?) vs tiered vs deposit.
8. **Who confirms delivery** in the demo: shop entering family code, or a verifier?
9. **Delivery code** generation, distribution, and abuse prevention.
10. **After a freeze:** re-proof + re-vote, admin review, or refund (or a combination).
11. **Objection timer** length and **freeze threshold** percentage.
12. **Refund mechanics:** automatic push vs donor claim; triggers.
13. **Currency:** AVAX only, or a stablecoin with PKR display?
14. **Admin enforcement:** single admin key vs multisig; whether a separate auditor role exists.
15. **Backend/database** needs (Section 11).
16. **Business model** for the platform.
17. **React vs Next.js.**
18. Be ready if judges ask about **crypto regulation in Pakistan** (not researched).

---

## 15. Important constraints that must not be changed

These are core principles from the planning. Don't change them without explicit approval from the project owner:

1. **Build on Avalanche** (sponsor requirement/expectation); use the Fuji testnet for development and demo.
2. **Hub model:** many registered organizations, many domains. Not the team acting as a single charity.
3. **Three parties:** Donor → Organization → Destination, with donors able to see where money went and where it reached.
4. **Every movement of money is on chain and publicly verifiable.**
5. **No beneficiary personal data on chain** (names, CNICs, faces). Use codes.
6. **Blockchain payments are irreversible:** the design must not send money before it's earned; freezes only protect funds still locked.
7. *(Recommended core, pending confirmation per Section 14.1)* The **team's wallet never holds donor money**, including for refunds; the **organization never holds cash**; funds move only by smart contract rules.
8. **Scope discipline:** finish the Must features fully before adding anything else.

---

## 16. Competitive landscape (for the pitch)

- **Alice (alice.si), UK:** freezes donations until charities prove outcomes, verified by an independent third party. Closest to the milestone idea. Built on Ethereum, ~2018–2019.
- **Binance Charity:** crypto donations to global causes; not a local hub.
- **Giveth:** blockchain giving community; aimed at crypto users.
- **Tayaba + Rumsan-Rahat (Pakistan):** described as the first tokenization of philanthropy in Pakistan; a single charity (water), not a hub.
- **Student projects** (e.g. NED University "TrustAid" on Ethereum Sepolia): similar trackers exist, so judges may have seen the basic idea.

**Positioning:** none is a **Pakistan-focused hub** with zakat, Qarz-e-Hasna, Qurbani, Ramadan ration, pay-to-destination with family codes, on low-fee Avalanche.

Pitch line: "Platforms like Alice proved that locked, milestone-based charity works. Nothing like it exists for Pakistan, where people give billions in zakat and sadaqah every year. We're building it for Pakistan, on Avalanche."

---

## 17. Prepared judge Q&A

| Question | Answer |
|---|---|
| What if the charity converts funds to cash? | It never gets cash. Money goes directly to the shop/hospital, step by step, after proof. |
| Money already sent and receipt is fake? | We pay only after confirmed delivery. A cheater loses one small step at most; the rest is frozen and refunded; the record is permanent. |
| Why would organizations join? | More donations from trust, overseas donors, free reports, protection from rumours, CSR sponsors, small NGOs build reputation through proof. |
| Why trust you? | We never hold the money. The contract is public and verified on Snowtrace. |
| Why Avalanche? | Fast and low fees, so more of each donation reaches people. |
| How do suppliers get paid if they won't deliver first? | They can see their payment is already locked and guaranteed; advance + automatic release on confirmed delivery (final model undecided). |
| How do you make money? | Ideas: small optional fee, CSR impact reports, grants (undecided). |

---

## 18. Related artifact

A planning roadmap doc, "Amanat: Blockchain Charity Hub Roadmap," exists in Claude (claude.ai artifact). It covers the same material in shorter form. This file is the more complete handover.
