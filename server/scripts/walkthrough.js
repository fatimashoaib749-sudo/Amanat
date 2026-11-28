// Live demo walkthrough. Start the API first (npm run demo -w @amanat/server), then in a
// second terminal:  npm run demo:walkthrough -w @amanat/server
// It runs the donation-to-milestone story against campaign 1 and prints each step.
// Everything happens on the LOCAL simulated chain: no Avalanche, no real money.
const base = process.env.DEMO_API_URL || 'http://127.0.0.1:8787'

async function api(method, path, account, body) {
  const res = await fetch(`${base}/api/v1${path}`, {
    method,
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(account ? { 'x-demo-account': account } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const json = await res.json()
  return { status: res.status, json }
}

const say = (n, text) => console.log(`\n${n}. ${text}`)
const tx = (r) => (r.json.transaction ? `   tx ${r.json.transaction.hash.slice(0, 18)}… (block ${r.json.transaction.blockNumber}, local simulated chain)` : '')

let c = (await api('GET', '/campaigns/1')).json.campaign
if (!c) throw new Error('The demo API is not running. Start it with: npm run demo -w @amanat/server')
console.log(`Campaign: ${c.title}  ·  ${c.money.donated.avax} of ${c.money.goal.avax} AVAX raised  ·  ${c.status}`)
if (c.currentMilestone !== 0 || c.milestones[0].state !== 'pending') {
  console.log('\nThis walkthrough expects a freshly seeded chain. Restart `npm run demo` for a clean run.')
  process.exit(0)
}

say(1, 'Sana tries to donate 5 AVAX: more than the remaining 4.5, so the contract refuses.')
let r = await api('POST', '/campaigns/1/donations', 'donor3', { amountAvax: '5' })
console.log(`   ${r.status} ${r.json.error?.code}: ${r.json.error?.message}`)

say(2, 'Sana donates exactly the remaining 4.5 AVAX. It is locked in the contract, not paid to anyone.')
r = await api('POST', '/campaigns/1/donations', 'donor3', { amountAvax: '4.5' })
console.log(`   donated ${r.json.campaign.money.donated.avax} · locked ${r.json.campaign.money.locked.avax} · released ${r.json.campaign.money.released.avax}`)
console.log(tx(r))

say(3, 'The organisation submits proof for milestone 1 (only its fingerprint goes on chain).')
r = await api('POST', '/campaigns/1/milestones/current/proof', 'org', { label: 'Ration shop receipt #4471', note: '500 bags of flour, rice and oil' })
console.log(`   proof ${r.json.milestone.proof.hash.slice(0, 18)}… · objection window ends ${r.json.milestone.objectionWindowEndsAt}`)
console.log(tx(r))

say(4, 'Bilal objects. He gave 2.5 of 10 AVAX = 25%, below the 30% freeze threshold.')
r = await api('POST', '/campaigns/1/milestones/current/objections', 'donor2')
if (!r.json.objections) { console.log('   unexpected reply:', r.status, JSON.stringify(r.json)); process.exit(1) }
const o = r.json.objections
console.log(`   objections ${o.freezeVotes.avax} / needed ${o.requiredToFreeze.avax} AVAX (${o.percentOfSnapshot}% of ${o.snapshotTotal.avax}) · frozen: ${o.frozen}`)

say(5, 'Releasing now is refused: the objection window is still open.')
r = await api('POST', '/campaigns/1/milestones/current/release', 'donor1')
console.log(`   ${r.status} ${r.json.error?.code}`)

say(6, 'Skip the 2-minute window (possible only on the simulated chain).')
await api('POST', '/demo/advance-time', null, { seconds: 121 })

say(7, 'Anyone can now trigger the release. The contract pays the ration shop directly.')
r = await api('POST', '/campaigns/1/milestones/current/release', 'donor1')
console.log(`   released ${r.json.released.amount.avax} AVAX to ${r.json.released.destination.label} · locked now ${r.json.campaign.money.locked.avax}`)
console.log(tx(r))

say(8, 'Sana tracks her own money: her 45% share moves with the campaign.')
r = await api('GET', '/donors/donor3/donations')
const mine = r.json.byCampaign.find((x) => x.campaignId === 1)
console.log(`   gave ${mine.youGave.avax} · share released ${mine.yourShareReleased.avax} · share still locked ${mine.yourShareLocked.avax}`)

say(9, 'The public ledger for this campaign:')
r = await api('GET', '/ledger?campaignId=1')
for (const e of r.json.data.slice().reverse()) console.log(`   ${e.at.slice(11, 19)}  ${e.type.padEnd(18)} ${e.txHash.slice(0, 14)}…`)
console.log('\nAll of the above ran on a local simulated chain. Nothing was sent to Avalanche, and no real money moved.')
