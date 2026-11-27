/*
 * FAQ copy. Answers describe the AGREED/RECOMMENDED design in PROJECT_CONTEXT.md
 * and say plainly where a rule is still undecided.
 */
export const FAQ = [
  {
    q: 'Who actually holds my donation?',
    a: 'A smart contract: a program on the Avalanche blockchain with its own address. Not the Amanat team’s wallet and not the charity’s. It can only move money according to its published rules.',
  },
  {
    q: 'Can a charity take the money as cash?',
    a: 'No. The contract pays each milestone directly to the destination, such as a ration shop, hospital or school. The charity manages the work and uploads proof, but never holds the funds.',
  },
  {
    q: 'What if a receipt is fake?',
    a: 'After a charity uploads proof, there is an objection window. Donors to that campaign can vote to freeze the milestone, weighted by how much they gave. A frozen milestone is not paid. A freeze can only protect money that is still locked; it cannot reverse a payment already made.',
  },
  {
    q: 'Can I get a refund?',
    a: 'Your share of money still locked in the contract can be returned by the contract if a campaign is frozen or cancelled. Money already paid to a destination cannot be pulled back automatically. The exact refund rules (timing and who can trigger them) are still being finalised.',
  },
  {
    q: 'If money was released, does that mean help arrived?',
    a: 'Not on its own. Released means the destination was paid. Delivery is recorded separately, for example when a family’s code is redeemed at a shop, and an audit is a further, human step.',
  },
  {
    q: 'Is the information on this site real?',
    a: 'Not yet. The smart contract has not been deployed, so every organisation, campaign, amount and transaction shown here is sample data, labelled as such.',
  },
  {
    q: 'Are beneficiaries’ names or photos put on the blockchain?',
    a: 'Never. The blockchain is public forever, so families are identified only by codes such as “Family #102”. No names, CNIC numbers or faces go on chain.',
  },
  {
    q: 'How is an organisation verified?',
    a: 'Amanat’s verifiers review its registration documents before it can create a campaign. Verification is a human check made off chain, and we label it that way.',
  },
  {
    q: 'Why Avalanche?',
    a: 'Transactions confirm in seconds and fees are very low, so more of each donation reaches people. Every transaction can be checked by anyone on the Snowtrace explorer.',
  },
  {
    q: 'What do I need to donate?',
    a: 'A crypto wallet that supports Avalanche, such as Core or MetaMask. Donating will be enabled once the contract is deployed.',
  },
  {
    q: 'How does Amanat make money?',
    a: 'This has not been decided. Options discussed include a small optional fee, impact reports for corporate sponsors, and grants.',
  },
]
