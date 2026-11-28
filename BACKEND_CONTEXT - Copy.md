# BACKEND_CONTEXT.md: Amanat (امانت)

> Backend handover document for Claude Code. Source of truth: the planning conversation for the Amanat project. **No code has been written yet.** Nothing below describes an existing implementation.
>
> Companion file: `PROJECT_CONTEXT.md` (whole-project context). If the two ever disagree, ask the project owner.

---

## 0. How to read this document

### 0.1 Status labels
| Label | Meaning |
|---|---|
| **[CONFIRMED]** | The project owner explicitly stated, chose, or confirmed it. Treat it as a requirement. |
| **[SUGGESTED]** | Proposed during planning and used as the working plan, but **not explicitly confirmed** by the owner. Follow it unless told otherwise; raise conflicts. |
| **[IDEA]** | Mentioned only as a possibility. Do **not** build it unless asked. |
| **[OPEN]** | Undecided. Ask the owner before implementing. |
| **[DERIVED]** | Not discussed directly. Inferred in this document **only to organize** discussed concepts (e.g. grouping them into database entities). Must be confirmed. |

### 0.2 What the backend discussion did and did not cover
Planning focused on **product logic and the smart contract**. A traditional backend (server, database, REST API, auth) was **barely discussed**:
- The only off-chain storage discussed is **IPFS via Pinata** for proof files.
- The frontend was planned to **read blockchain events directly via ethers.js**.
- **No** database technology, server framework, API style, hosting, or authentication method beyond wallet connection was ever chosen.

Sections 11 and 12 therefore list **candidate** entities and operations derived from discussed features, clearly marked [DERIVED]. The decision whether a separate backend server/database exists at all is **[OPEN]** (Section 18).

### 0.3 Development status
**NOT YET DEVELOPED: everything.** Code snippets are illustrative planning sketches.

---

## 1. Project overview and objectives

### 1.1 Context [CONFIRMED]
- **Event:** BASECAMP 2026, GIKI's largest blockchain hackathon, organized by **AVAX Team1 (Avalanche community) × GDGoC GIKI**.
- **Dates:** 27–28 November 2026, Incubation Center, GIKI, from 6:00 PM on 27 Nov.
- **Timeline:** Day 1 (27 Nov): blockchain workshop, Anti-Gravity credits distribution, theme reveal, dinner. Day 2 (28 Nov): project submission, closing ceremony, swag distribution. Within a week after: evaluation and winner announcement.
- **Prizes:** $1,000 USD prize pool; top projects eligible for up to $10,000 funding.
- First hackathon for the team; the goal is to win.
- **The official theme was revealed on Day 1 but has not been shared in planning.** [OPEN]

### 1.2 What Amanat is
- **[CONFIRMED]** A **blockchain charity tracker**, built as a **hub**: registered organizations (example given by owner: **Edhi**) run campaigns across **different charity domains** (owner named **flood relief**).
- **[CONFIRMED]** Three parties: **Donor → Organization → Destination** (where the donation is needed/used).
- **[CONFIRMED]** Many users (owner's example: **100 people**) donate **through blockchain**; the donation is **tracked** so the user can see **where the money is going and where it reached**.
- **[CONFIRMED]** Organizations must also benefit and have a reason to trust the platform.
- **[CONFIRMED]** There must be a refund mechanism (Rs 1,000 example, Section 9).
- **[CONFIRMED as a constraint]** Suppliers usually won't deliver first and wait for payment; the payment design must handle this (Section 10).
- **[SUGGESTED]** Key differentiator: Amanat not only **shows** where money goes; it **controls** where it goes. Funds are locked in a smart contract and released in steps, with proof, directly to destinations.
- **[OPEN]** The name "Amanat" was suggested; the owner now uses "Amanat (امانت)" in requests, which suggests acceptance, but it was never explicitly confirmed.

### 1.3 Problems it solves [SUGGESTED framing, accepted in discussion]
1. Donors don't know whether money reaches anyone.
2. Small, honest charities have no reputation, so they get few donations ("proof replaces fame").
3. Honest charities face rumours of misuse.
4. Overseas Pakistanis face slow, expensive transfers.

### 1.4 Platform model [CONFIRMED in practice]
The owner asked whether to become a charity company taking sponsorships instead of a hub. The recommendation was to **remain a hub** and use "our team runs the first campaigns with sponsors" only as a launch strategy. The owner continued with the hub model.

---

## 2. User roles and permissions

| Role | Who | Permissions (discussed) | Restrictions (discussed) | Status |
|---|---|---|---|---|
| **Donor** | Individuals, overseas Pakistanis, companies/sponsors | Browse campaigns; donate via wallet; track own donation; view public trail; vote to freeze (if they donated to that campaign); claim refund | Cannot move locked funds; cannot vote on campaigns they didn't fund; one vote per wallet per step | Donate + track [CONFIRMED]; vote + refund [SUGGESTED] |
| **Organization** | Registered charities (Edhi, small local NGOs) | Register; create campaigns; set milestones and destination wallets; upload proof; request release; post updates | Cannot withdraw locked funds freely; in the suggested design never receives cash | Registered orgs + campaigns [CONFIRMED]; rest [SUGGESTED] |
| **Destination / supplier** | Ration shop, hospital, school, supplier, transport company | Receive payments from contract; confirm delivery (enter family code) | Paid only when release rules are met | Party [CONFIRMED]; mechanics [SUGGESTED]/[OPEN] |
| **Beneficiary family** | End recipients | Present a code at shop to collect help | Never identified on chain | [SUGGESTED] |
| **Admin / verifier (our team)** | Platform team | Approve/verify orgs; verified badge; flag fake campaigns; review frozen cases | Must never hold or move donor funds | [SUGGESTED] |
| **Auditor / independent verifier** | Not defined | Only discussed as "admin/verifier review" and via the competitor Alice's independent third-party validation | n/a | [OPEN] |
| **Public** | Anyone, no login | View live money trail, campaigns, impact | Read only | [SUGGESTED] |

**Authentication:** only **wallet connection** (Core wallet; MetaMask also works) was discussed. Email/password, sessions, or role assignment mechanics are [OPEN].

---

## 3. Organisation registration and verification

Discussed:
- **[CONFIRMED]** Organizations are **registered** on the platform ("organization will be our registered like Edhi").
- **[SUGGESTED]** Admin **verifies/approves** organizations; only approved organizations can create campaigns.
- **[SUGGESTED]** Approved organizations get a **verified badge**.
- **[IDEA]** **Trust score**, e.g. "98% of milestones completed with proof," built from proven work; goes up with honest completed steps.
- **[IDEA]** Penalties for cheating: trust score drops, organization banned, permanent public record.
- **[SUGGESTED]** On-chain functions sketched: `registerOrg()` (charity) and `approveOrg()` (admin).

Not discussed → [OPEN]:
- Registration fields and required documents (e.g. NGO registration proof).
- Where verification documents are stored (must not be public on chain if sensitive).
- The verification process, rejection, re-application, suspension flow.
- Whether one organization can have multiple wallets/users.

Go-to-market note [SUGGESTED]: the best first users are **small and medium honest charities with no reputation yet**; large ones like Edhi and Saylani later.

---

## 4. Campaign creation and management

### 4.1 Campaign fields [SUGGESTED]
- Title
- **Domain** (see 4.3)
- Goal amount
- **Milestones:** description + amount per step
- **Destination wallet per milestone** (shop / hospital / school / supplier / transport)
- Proof per milestone (hash, linked IPFS file)
- Release status per milestone
- Example given: "Flood relief Sindh: 500 ration bags, goal $2,000"; "Flood relief Dadu: 500 ration bags."

### 4.2 Campaign operations [SUGGESTED]
- Create campaign (`createCampaign()`)
- Upload proof per milestone (`submitProof()`)
- Request release (`releaseMilestone()` callable after objection period)
- Post progress updates (e.g. "200 bags delivered today") [SUGGESTED, Good-to-have]
- Cancel campaign → refunds [SUGGESTED]; cancellation rules [OPEN]
- Browse/filter campaigns by domain [SUGGESTED, Must]

### 4.3 Domains

| Domain | Example | Special rule discussed | Status |
|---|---|---|---|
| Flood / disaster relief | 500 ration bags for Dadu | **Emergency mode:** first ~30% released immediately, the rest only with proof | Domain [CONFIRMED]; rule [IDEA] |
| Zakat | Eligible families | Kept **separate** from other donations; only to **verified eligible** families; zakat calculator | [IDEA] |
| Sadaqah | General charity | No special rules | [IDEA] |
| Medical | "Ahmed's heart surgery: Rs 800,000" | Paid **directly to hospital**; hospital confirms bill | [IDEA] |
| Education | School fees for a year | **Monthly** release to school; stops automatically if student leaves | [IDEA] |
| Orphan sponsorship | Monthly child support | Recurring; updates without name/face | [IDEA] |
| Food / Ramadan ration | Ration packs | **Family code** at shop; shop paid only when code used | [IDEA] |
| Qurbani | Share of an animal | Proof qurbani done and meat distributed | [IDEA] |
| Building projects | Hand pump, school, masjid | Milestones: foundation → walls → roof → done, photos each step | [IDEA] |
| Clean water | Hand pumps, filters | n/a | [IDEA] |
| Qarz-e-Hasna | Interest-free loan to tailor/vegetable cart | **Repayment tracked**; returned money reused for next person | [IDEA] (considered most original) |

- **[SUGGESTED]** Demo set: **Flood relief, Zakat, Qarz-e-Hasna**. [OPEN] final choice.
- Domain-specific rules imply per-domain release logic; whether to implement any for the hackathon is [OPEN].

---

## 5. Complete donation workflow

### 5.1 Owner's described flow [CONFIRMED wording]
> "We are making the charity tracker where organization will be registered like Edhi. The user donates us money, for example 100 people, they donate us through blockchain, we give that in a bulk to the organization, then it tracks down where the donation went, the user figures out where it went."

### 5.2 Suggested flow (replaces "donate to us" and "bulk to org") [SUGGESTED, not explicitly confirmed]
1. **Organization joins.** It registers; the admin verifies and gives a badge.
2. **Campaign created.** Domain, goal, milestones, destination wallets. On chain.
3. **Donors give.** They browse the hub, pick a campaign, and donate via wallet (the wallet pops up "Approve 10 AVAX?").
4. **Money locked.** Donations are pooled in the **smart contract's address**, not the team's wallet, not the organization's.
5. **Work done, proof uploaded.** Receipt/photo → IPFS; hash → contract.
6. **Objection period.** Donors may vote to freeze.
7. **Release.** If not frozen, the contract pays the **destination directly**, step by step (not in bulk to the org).
8. **Help reaches the family.** Family code redeemed at shop; recorded.
9. **Donor tracks everything.** The frontend reads events → timeline: given → locked → released → reached. Verifiable on Snowtrace.

Reasoning given: if money comes to "us" first, the team becomes a middleman people must trust; if the org gets it all at once, tracking after that is "just their word." **[OPEN]** owner confirmation (Section 18, item 1).

### 5.3 Worked example (from planning)
Ali donates **10 AVAX** to "Flood relief Dadu":
- `Ali's wallet → contract`: 10 AVAX locked. Event: "Ali gave 10 AVAX to Campaign #1 at 6:05 PM."
- Step 1 (buy ration), receipt uploaded: `contract → ration shop wallet` 4 AVAX. Event: "4 AVAX released to the ration shop for Step 1, receipt fingerprint: 7a3f..."
- Family code used: Event: "Family #102 received ration."
- Step 2 (delivery), photos: `contract → transport company wallet` 6 AVAX.
- Ali's view: "You gave 10 AVAX → 4 AVAX went to the ration shop (receipt ✅) → 6 AVAX went to transport (photos ✅) → 3 families received ration."

### 5.4 What a transaction records (discussed)
Who (wallet address), what (action), how much, when, unique transaction hash. Every state change (donate, create campaign, upload proof hash, release, vote, delivery confirmation) is a transaction; reading is free.

### 5.5 Pooling and proportions [SUGGESTED]
Many donors' funds are pooled per campaign. Each donor's contributed amount is recorded (for vote weight and proportional refunds).

---

## 6. Payment processing requirements

- **[SUGGESTED]** Payments in **AVAX** on the **Avalanche Fuji testnet** (free test AVAX from faucet). No real money during development/demo.
- **[SUGGESTED]** Donors pay via **Core wallet** (MetaMask also works); each payment is a signed transaction with a small gas fee in AVAX.
- **[SUGGESTED]** All payouts are made **by the smart contract** directly to destination wallets.
- **[IDEA]** Show **PKR equivalents** next to AVAX.
- **[IDEA]** QR-code donation, monthly/recurring donation, anonymous donation.
- **[OPEN]** Stablecoin vs AVAX; any fiat on/off ramp (never discussed); real-money (mainnet) operation; fee handling.
- **[IDEA]** Platform revenue: small optional fee, CSR impact reports for companies, grants. Not decided.
- **Constraint discussed:** blockchain payments are **irreversible**; never pay before it's earned.
- **Limitation discussed:** once money becomes cash off chain, it can't be tracked; hence direct-to-destination payment.

---

## 7. Blockchain architecture and smart contracts

### 7.1 Components [SUGGESTED]
1. **Website (frontend):** React or Next.js + ethers.js.
2. **Wallet:** Core wallet; signs and sends transactions.
3. **Smart contract:** Solidity on Avalanche Fuji; holds locked money, stores campaigns/milestones, enforces rules, emits events.
4. **File storage:** IPFS via Pinata; receipt photos; only the hash on chain.

Flow: Website → (sign and send) Wallet → (transaction) Smart contract → (pays after proof) Destination. Website → (receipt photo) IPFS → (hash only) Smart contract. Smart contract → (events) Website.

### 7.2 Core blockchain concepts relied on
- Each block stores the previous block's hash → tampering is detectable.
- Smart contract has **its own address** and holds funds; only its code can move them; code is fixed after deployment; code is public and can be verified on Snowtrace.
- **Events** are the "diary" the frontend reads.
- **Hashes** prove files weren't swapped (changing a receipt changes its hash).

### 7.3 Contract functions (planning sketch) [SUGGESTED]

| Function | Caller | Rule |
|---|---|---|
| `registerOrg()` | Charity | Registers organization |
| `approveOrg()` | Admin | Only approved orgs can create campaigns |
| `createCampaign()` | Charity | Domain, goal, milestones, amount per step, destination per step |
| `donate()` | Donor | Funds locked; donor's amount recorded |
| `submitProof()` | Charity | Stores receipt hash for a step; starts objection timer |
| `voteToFreeze()` | Donor | Only donors of that campaign; one vote per wallet; within timer; weight = amount donated |
| `releaseMilestone()` | Anyone, after timer (sketch also listed "contract or admin") | Pays step's destination only if proof exists and freeze votes < threshold |
| `redeemCode()` | Shop | Valid, unused family code → pays shop for one delivery |
| `refund()` | Donor | Returns donor's share of locked funds if frozen/cancelled |
| `getCampaign()` | Anyone | Free read |

**Events [SUGGESTED]:** `Donated`, `ProofSubmitted`, `VoteCast`, `MilestoneReleased`, `CodeRedeemed`, `Refunded`.

### 7.4 Illustrative code from planning (not final)
```solidity
// Donor puts money in
function donate(uint campaignId) public payable {
    campaigns[campaignId].balance += msg.value;
}

// Money goes out ONLY if proof exists, and ONLY to the shop
function releaseMilestone(uint campaignId, uint step) public {
    require(proofUploaded[campaignId][step], "No proof yet");
    payable(shopWallet).transfer(amountForStep);
}

function voteToFreeze(uint campaignId, uint step) public {
    require(donated[campaignId][msg.sender] > 0, "Not a donor");
    require(!hasVoted[campaignId][step][msg.sender], "Already voted");
    require(block.timestamp < proofTime[campaignId][step] + 48 hours, "Voting closed");

    hasVoted[campaignId][step][msg.sender] = true;
    freezeVotes[campaignId][step] += donated[campaignId][msg.sender];
}

function releaseMilestone(uint campaignId, uint step) public {
    require(block.timestamp >= proofTime[campaignId][step] + 48 hours, "Wait for voting to end");
    require(freezeVotes[campaignId][step] * 100 < totalDonated[campaignId] * 30, "Frozen by donors");
    payable(destination[campaignId][step]).transfer(amountForStep[campaignId][step]);
}
```

### 7.5 Network
- **Avalanche Fuji testnet** for dev and demo [SUGGESTED; Avalanche is effectively required because the sponsor is AVAX Team1].
- **Snowtrace** explorer to show transactions publicly in the demo [SUGGESTED].

---

## 8. Fund locking, allocation and release mechanisms

### 8.1 Custody principle [SUGGESTED, strongly; owner confirmation OPEN]
- All donations are locked in the **smart contract**, "not in our wallet, not the charity's."
- The organization **manages and proves**, never touches cash.
- Normal charity: Donor → Organization (holds cash) → Destination. Amanat: Donor → **Smart contract (holds cash)** → Destination; organization manages and proves.

### 8.2 Allocation [SUGGESTED]
- A campaign's funds are split into **milestones**, each with a fixed amount and a destination wallet.
- Example split: Step 1 "Buy 500 ration bags" → receipt → **40%** released; Step 2 "Deliver to the village" → photos → the rest.

### 8.3 Release rules [SUGGESTED]
1. Proof (hash) submitted for the step.
2. Objection period passed (**48 hours** real; **~2 minutes** for the demo).
3. Freeze votes < threshold (**example 30%** of the campaign's donated amount).
4. The contract pays the step's **destination wallet** directly.

### 8.4 Freeze voting [SUGGESTED]
- Only donors of that campaign; one vote per wallet; inside the objection period; each vote is a transaction.
- **Vote weight = amount donated** (stops someone making 100 fake wallets with 0.01 each).
- If ≥ threshold → funds stay locked.
- After a freeze, options: (1) charity uploads better proof → new vote; (2) admin/verifier reviews; (3) refund donors if work can't be proven. For the hackathon, "option 1 or 3 is enough." [OPEN] which.
- Threshold "you choose" → [OPEN].

### 8.5 Critical limitation (raised by owner) [CONFIRMED]
A freeze **cannot undo payments already sent**. It protects only funds still locked. Mitigations [SUGGESTED]: pay after confirmed delivery; small steps; freeze remaining steps and refund; trust score drop/ban; permanent public record; supplier deposit.

### 8.6 Other release modes [IDEA]
- **Emergency mode** (disaster): first 30% immediately, rest with proof.
- **Recurring monthly** release (education, orphan sponsorship).
- **Qarz-e-Hasna**: loans out, repayments back into the pool for reuse.
- **Pay per delivery** via family codes (Section 10).

---

## 9. Refunds: the Rs 1,000 example and all rules discussed

### 9.1 The owner's exact scenario [CONFIRMED as the example]
> "If the money is donated, like user 1 donates 1000 rs, and the organization says 600 rs is used up till now, and you realize it's wrong, the user freezes it. Then we get the money back from the organization by law and everything. The refund is then given through our wallet?"

### 9.2 Answer given (refund design) [SUGGESTED]
**Refunds do not come from the team's wallet.**

| Money | Where it is | What happens |
|---|---|---|
| **Not yet spent: Rs 400** | Locked in the smart contract | User freezes; user clicks **Refund**; the contract sends their share back **automatically**. "No law, no waiting, and not through your wallet." |
| **Already sent: Rs 600** | Destination's (shop's) wallet | **Cannot be reversed** on chain. Only recoverable outside the blockchain: complaint, law, police; slow, not guaranteed. "Your team isn't a court"; don't promise donors this money will come back. Alternative: covered by the supplier deposit. |
| **Recovered through law** | Must **not** stay in the team wallet | Put **back into the smart contract (refund pool)**; donors claim from there, so everyone can see it come in and go back out. |

Additional points:
- In the suggested design the Rs 600 shouldn't have been with the organization at all; it would have gone from the contract directly to the shop, only after delivery was confirmed. The "organization misused it" case mostly can't happen; the remaining risk is e.g. a fake shop colluding with a charity.
- **Proportional refunds:** with 100 donors, each gets back their share ("if you gave 10% of the total, you get 10% of what's left").
- **Supplier security deposit [IDEA]:** suppliers lock a deposit (e.g. the size of one step) to join; if they cheat, the contract takes it automatically and adds it to the donors' refund, with no court needed.
- **Pitch rule [SUGGESTED]:** "Our team's wallet never holds donor money, not even for refunds. Refunds come from the contract."

### 9.3 Refund triggers [SUGGESTED]
- Campaign frozen by donor vote.
- Campaign cancelled or failed.
- Charity cannot prove the work after a freeze.

### 9.4 Refund rules [OPEN]
Claim-based vs automatic push; refund deadlines; what happens to unclaimed refunds; how legal recoveries enter the pool; who triggers cancellation.

---

## 10. Supplier registration and staged payment mechanisms

### 10.1 Owner's constraint [CONFIRMED]
> "No supplier first gives you time to confirm it and then you give them the money."
Suppliers generally won't deliver first and wait for confirmation before payment.

### 10.2 Mechanisms discussed (none finalized) [OPEN which]

| Mechanism | Details | Status |
|---|---|---|
| **Pay after delivery** | Supplier delivers → family confirms with code → contract pays. Fake receipts don't matter because no delivery means no payment. Originally called "the strongest version." | [SUGGESTED], challenged by owner |
| **Visible locked guarantee** | Supplier can see on chain that money for their order is already locked and reserved for them; condition is delivery. "Better than normal credit (udhaar), where the buyer might never pay." | [IDEA] (main answer to the concern) |
| **Staged split** | **30% advance** at order, **70%** after confirmed delivery (an earlier message used **20% / 80%**). Only the advance is at risk. | [IDEA]; percentages [OPEN] |
| **Instant per-delivery payment** | Family collects ration → shop enters code → shop paid within seconds, bag by bag. | [IDEA] |
| **Tiered trust** | New supplier: small advance, most after delivery. Good record: bigger advance. Deposit locked: most money upfront. | [IDEA] |
| **Security deposit** | Supplier locks deposit to join; taken and given to donors if they cheat. Mentioned as a future feature. | [IDEA] |

Prepared judge answer: "Suppliers don't have to trust us. They can see on the blockchain that their payment is already locked and guaranteed. They get an advance to start, and the rest is released automatically the moment delivery is confirmed, often within seconds."

### 10.3 Supplier registration
Only discussed implicitly (destination wallets set per milestone; the deposit "to join"; trust record). Registration fields, approval, and identity are [OPEN].

### 10.4 Family delivery codes [SUGGESTED]
- A family gets a code (e.g. **Family #102**), shows it at the shop, collects ration.
- The shop enters the code → contract checks valid and **unused** → records delivery → pays the shop for that delivery.
- Generation, distribution, storage, and abuse prevention are [OPEN].

---

## 11. Database entities and relationships [DERIVED]

> ⚠️ **No database was designed or chosen in planning.** The entities below are derived **only** from concepts discussed, to help Claude Code organize them. For each, whether it lives **on chain**, **off chain (DB)**, or **both** is [OPEN] unless noted. Confirm before implementing.

### 11.1 Candidate entities

**Organization**
- wallet address; name; verification status (pending/approved, per discussed approval); verified badge; trust score [IDEA]; banned flag [IDEA]
- Relationships: has many Campaigns.
- Discussed on chain: `registerOrg`, `approveOrg`.

**Campaign**
- id; organization; title; domain; goal amount; total donated; balance locked; status (active/frozen/cancelled/completed [DERIVED]); progress updates [SUGGESTED]
- Relationships: belongs to Organization; has many Milestones; has many Donations.
- Discussed on chain: yes (`createCampaign`).

**Milestone (step)**
- campaign; step index; description; amount for step; destination wallet; proof hash; proof timestamp (starts objection timer); freeze vote total; released flag
- Relationships: belongs to Campaign; has one/many Proofs; has many Votes; pays one Destination.
- Discussed on chain: yes.

**Donation**
- donor wallet; campaign; amount; timestamp; transaction hash
- Relationships: Donor many-to-many Campaign through Donation; donor total per campaign needed for vote weight and refunds.
- Discussed on chain: yes (`Donated` event, `donated[campaignId][donor]`).

**Donor**
- wallet address only (no profile fields discussed); anonymous donation [IDEA]
- Relationships: has many Donations, Votes, Refunds.

**Proof / Evidence**
- milestone; IPFS file reference; hash; uploaded by; timestamp
- Discussed: file on IPFS (Pinata), hash on chain.

**Vote (freeze vote)**
- milestone; donor wallet; weight (= donated amount); timestamp
- Constraint: one per donor per milestone.

**Destination / Supplier**
- wallet address; type (shop, hospital, school, supplier, transport); deposit [IDEA]; trust record [IDEA]
- Relationships: receives Releases; redeems DeliveryCodes.

**DeliveryCode (beneficiary code)**
- code (e.g. "Family #102"); campaign/milestone; used flag; redeemed by (shop); timestamp
- **No personal data** of the family.

**Release / Payout**
- milestone; destination; amount; transaction hash; timestamp (`MilestoneReleased` event)

**Refund**
- donor; campaign; amount; transaction hash; timestamp (`Refunded` event); refund pool [SUGGESTED]

**Admin**
- wallet address(es); actions: approve org, flag campaign, review frozen case.

**Loan (Qarz-e-Hasna) [IDEA]**
- borrower reference (no PII on chain); amount; repayments; reused flag.

### 11.2 Relationship summary [DERIVED]
```
Organization 1 ── * Campaign 1 ── * Milestone 1 ── * Proof
                        │                 │
                        │                 ├── * Vote * ── 1 Donor
                        │                 ├── 1 Release ── 1 Destination
                        │                 └── * DeliveryCode ── redeemed by 1 Destination
                        ├── * Donation * ── 1 Donor
                        └── * Refund   * ── 1 Donor
```

### 11.3 Data that must never be stored on chain [SUGGESTED, strongly]
Beneficiaries' names, CNICs, face photos. Use codes. Sensitive organization verification documents should also stay off public chain [DERIVED from the same principle; confirm].

---

## 12. Backend functionality and API requirements [DERIVED]

> ⚠️ **No API was designed.** Planning assumed the frontend talks to the **smart contract via ethers.js** and reads **events**, plus **IPFS uploads via Pinata**. Whether a separate backend API exists is [OPEN]. Below are the operations the system must support, derived from discussed features. Implement them as contract calls, backend endpoints, or both, as decided.

### 12.1 Write operations (state changes)
| Operation | Actor | Source in discussion |
|---|---|---|
| Register organization | Charity | `registerOrg()` |
| Approve organization / grant badge | Admin | `approveOrg()`, verified badge |
| Flag fake campaign | Admin | admin features list |
| Create campaign (with milestones + destinations) | Charity | `createCampaign()` |
| Post campaign update | Charity | "200 bags delivered today" |
| Donate | Donor | `donate()` |
| Upload proof file → get hash | Charity | IPFS/Pinata |
| Submit proof hash for milestone | Charity | `submitProof()` |
| Vote to freeze | Donor | `voteToFreeze()` |
| Release milestone | Anyone after timer / contract / admin | `releaseMilestone()` |
| Redeem family delivery code | Shop | `redeemCode()` |
| Claim refund | Donor | `refund()` |
| Review frozen case | Admin/verifier | freeze options |

### 12.2 Read operations
| Operation | Consumer | Source |
|---|---|---|
| List campaigns, filter by domain | Public/Donor | browse feature |
| Campaign detail (goal, raised, milestones, proofs, status) | Public/Donor | `getCampaign()` |
| Donor timeline ("track my money" by wallet) | Donor | given → locked → released → reached |
| Donation history | Donor | Good-to-have |
| Live public money trail | Public | every donation and payment, real time |
| Impact dashboard (families helped, total tracked, e.g. "2,350 families helped, Rs 4.5M tracked") | Public | Good-to-have |
| Map of where help reached | Public | [IDEA] |
| Org trust score | Public | [IDEA] |
| Automatic reports for orgs (donors, auditors, government) | Organization | benefit to orgs |
| CSR impact reports | Companies | [IDEA] revenue |
| Zakat calculator | Donor | [IDEA] |

### 12.3 Event indexing
The frontend reads contract events (`Donated`, `ProofSubmitted`, `VoteCast`, `MilestoneReleased`, `CodeRedeemed`, `Refunded`) to build timelines. Whether a backend indexes/caches events is [OPEN].

---

## 13. Evidence submission and auditing

- **[SUGGESTED]** The organization uploads **receipts and photos** per milestone (e.g. receipt for buying 500 ration bags; delivery photos).
- **[SUGGESTED]** File → **IPFS (Pinata)**; the file's **hash** → smart contract. If someone later swaps the photo, the hash won't match → caught.
- **[SUGGESTED]** Submitting proof starts the **objection period**; donors review the proof on the website and may vote to freeze.
- **[SUGGESTED]** Delivery evidence via **family code redemption** at the shop.
- **[IDEA]** Hospital confirms the bill (medical); school confirms enrolment (education, implied by "stops if student leaves").
- **[SUGGESTED]** Every action is publicly auditable on chain and viewable on **Snowtrace**.
- **[SUGGESTED]** Automatic reports for donors, auditors and government from on-chain records.
- **[OPEN]** Format/size limits, who can view raw files, verification of evidence authenticity beyond donor voting and admin review.

---

## 14. Admin and auditor functionality

- **[SUGGESTED]** Admin: approve organizations; verified badge; flag fake campaigns ("stop scams early"); review frozen cases.
- **[SUGGESTED, strongly]** Admin **never holds or moves donor funds**.
- **[IDEA]** Ban cheaters; trust score management.
- **[OPEN]** Separate **auditor / independent verifier** role. Reference: competitor Alice uses an independent third party to validate outcomes.
- **[OPEN]** Admin key model (single wallet vs multisig), admin powers in the contract, and limits on admin override.

---

## 15. Security requirements

Discussed:
1. **[SUGGESTED, strongly]** Funds held only by the smart contract; team wallet never holds donor money (including refunds); organizations never hold cash.
2. **[CONFIRMED]** Blockchain payments are irreversible → never pay before earned.
3. **[SUGGESTED]** Only approved organizations can create campaigns.
4. **[SUGGESTED]** Only donors of a campaign can vote; **one vote per wallet per step**; votes only within the objection period.
5. **[SUGGESTED]** Vote weight by donated amount to prevent fake-wallet (Sybil) attacks.
6. **[SUGGESTED]** Release requires proof + passed objection period + freeze votes below threshold.
7. **[SUGGESTED]** Proof integrity via hashes on chain.
8. **[SUGGESTED]** Delivery codes must be valid and **unused** (no double redemption).
9. **[SUGGESTED, strongly]** No beneficiary PII on chain.
10. **[SUGGESTED]** Contract code public and verified on Snowtrace; contract rules can't be changed after deployment.
11. **[IDEA]** Supplier deposit as an economic security mechanism.
12. **[SUGGESTED]** Small milestone steps limit maximum loss to one step.

Not discussed → [OPEN]: reentrancy/transfer safety, access-control implementation, upgradeability (note: "rules can't be changed" was a stated property), backend auth, rate limiting, file upload validation, key management.

---

## 16. Frontend and backend integration requirements

- **[SUGGESTED]** Frontend: React or Next.js.
- **[SUGGESTED]** Wallet connection via Core wallet; the user approves each transaction in a wallet popup.
- **[SUGGESTED]** ethers.js to call contract functions and read events.
- **[SUGGESTED]** Proof upload from the frontend → IPFS (Pinata) → hash → `submitProof()`.
- **[SUGGESTED]** Timelines built from events (reads are free).
- **[SUGGESTED]** Snowtrace links for each transaction.
- **[IDEA]** PKR display, QR donation.

Screens requiring backend/contract data:
- Donor: campaign browse (domain filters, badges), campaign page, donate, track my money/timeline, history, vote to freeze, refund.
- Organization: create campaign, milestones, destination wallets, upload proof, request release, updates, (trust score).
- Shop/destination: enter family code, see payments.
- Admin: approve orgs, flag campaigns, review frozen cases.
- Public: live money trail, impact dashboard, (map).

**Feature priority [SUGGESTED]:**
- **Must:** browse + filters; donate; track my money; create campaign with milestones/destinations; upload proof; request/execute release; public live money trail.
- **Good:** delivery codes; vote to freeze; refund; admin approval/badge; impact dashboard; org updates.
- **Extra:** trust score; zakat calculator; NFT thank-you badge; PKR prices; QR donate; monthly giving; anonymous donation; map; supplier deposit.

**Build order [SUGGESTED]:** (1) setup wallets/faucet/repo → (2) contract core (`createCampaign`, `donate`, `submitProof`, `releaseMilestone`, events), test in Remix, deploy to Fuji → (3) website core → (4) connect via ethers.js, timeline and trail → (5) IPFS proof upload → (6) delivery codes → vote to freeze → refund → (7) polish, seed 3 demo campaigns → (8) rehearse, record a backup video.

**Demo requirements [SUGGESTED]:** objection timer ~2 minutes; two donor wallets to demonstrate a freeze; a second step showing family code redemption paying the shop; Snowtrace view of locked funds.

---

## 17. Technical decisions already made

| Decision | Detail | Status |
|---|---|---|
| Blockchain | Avalanche | [CONFIRMED by context: sponsor AVAX Team1; strongly recommended] |
| Network | Fuji testnet, faucet AVAX | [SUGGESTED] |
| Token | AVAX (test) | [SUGGESTED]; stablecoin [OPEN] |
| Contract language | Solidity | [SUGGESTED] |
| Contract tooling | Remix (browser) | [SUGGESTED] |
| Wallet | Core wallet (MetaMask also works) | [SUGGESTED] |
| Frontend | React **or** Next.js | [SUGGESTED]; choice [OPEN] |
| Chain library | ethers.js | [SUGGESTED] |
| File storage | IPFS via Pinata | [SUGGESTED] |
| Explorer | Snowtrace | [SUGGESTED] |
| AI coding aid | Google Antigravity credits from event | [IDEA] |
| Platform model | Hub (not a charity company) | [CONFIRMED in practice] |
| Custody | Smart contract only | [SUGGESTED, strongly]; owner confirmation [OPEN] |
| Objection timer | 48h real / ~2 min demo | [SUGGESTED]; exact [OPEN] |
| Freeze threshold | 30% of donated (example) | [OPEN] |
| Vote weight | Proportional to donation | [SUGGESTED] |
| Privacy | No beneficiary PII on chain | [SUGGESTED, strongly] |
| Backend server / database | n/a | [OPEN], never discussed |

---

## 18. Unresolved questions and decisions

1. **⚠️ Fund flow:** The owner described "donate to **us**," "give it in **bulk** to the organization," and refunds "through **our** wallet." Suggested design: contract holds funds, step-by-step release to destinations, refunds from contract. **Not explicitly confirmed.** Resolve first.
2. **Is there a separate backend server and database at all?** If yes: technology, hosting, what lives off chain.
3. **Authentication** beyond wallet connection; how roles are assigned.
4. **Organization registration** fields, documents, storage, verification flow.
5. **Supplier registration** and the staged payment model (pay-after-delivery vs 30/70 vs 20/80 vs tiered vs deposit).
6. **Delivery codes:** generation, distribution, storage, abuse prevention; who confirms delivery in the demo (shop vs verifier).
7. **After a freeze:** re-proof + re-vote, admin review, or refund.
8. **Objection timer** and **freeze threshold** values.
9. **Refund mechanics:** claim vs automatic; triggers; unclaimed funds; legal recovery entering the refund pool.
10. **Admin model:** single key vs multisig; whether a separate auditor role exists.
11. **Currency:** AVAX only or stablecoin; PKR display.
12. **Which domains** to implement (suggested demo: Flood, Zakat, Qarz-e-Hasna) and whether any domain-specific rules (emergency mode, recurring, zakat eligibility, loan repayment) are in scope.
13. **React vs Next.js.**
14. **Event indexing/caching** strategy.
15. **Business model / platform fee.**
16. **Hackathon theme** (revealed Day 1, unknown here) and **submission time** on 28 Nov.
17. **Team size and roles.**
18. **Final name** confirmation (Amanat / امانت).
19. Crypto regulation in Pakistan: not researched; judges may ask.

---

## 19. Constraints that must not be changed (without owner approval)

1. Build on **Avalanche** (Fuji for dev/demo).
2. **Hub** model: many registered organizations, multiple domains.
3. **Donor → Organization → Destination**, with donors able to see where money went and where it reached.
4. Every money movement on chain and publicly verifiable.
5. **No beneficiary PII on chain.**
6. Payments are irreversible → don't pay before earned; freezes protect only locked funds.
7. *(Pending confirmation, item 18.1)* Team wallet never holds donor money (including refunds); organizations never hold cash; only contract rules move funds.
8. Finish **Must** features end to end before adding others.
