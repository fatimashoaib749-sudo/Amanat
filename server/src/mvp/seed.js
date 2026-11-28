import { keccak256, parseEther, toHex } from 'viem'
import { read, send } from './chain.js'

/**
 * Demo data, created through the real contract on the local chain when it is first
 * deployed. Titles say "(demo)" so nobody mistakes them for real campaigns.
 *
 * Campaign 1, "Flood relief, Dadu (demo)": 5.5 of 10 AVAX raised, ready for a live
 *   donation, proof, objection and release.
 * Campaign 2, "Ramadan ration packs (demo)": fully funded; proof for milestone 1 is
 *   under objection with a 30-minute window (campaigns may choose longer than the
 *   2-minute minimum, F4), so voting can be shown live without racing the clock.
 */
export async function seedDemo(ctx) {
  const day = 86400
  const now = Number((await ctx.pub.getBlock()).timestamp)
  const window = Number(await read(ctx, 'minObjectionWindow'))
  const addr = (id) => ctx.personas.find((p) => p.id === id).address

  await send(ctx, 'org', 'registerOrg', ['Dadu Riverbank Trust', ''])
  await send(ctx, 'admin', 'approveOrg', [addr('org')])
  await send(ctx, 'org2', 'registerOrg', ['Quetta Women Welfare', ''])
  await ctx.store.update((d) => {
    d.orgs[addr('org')] = { about: 'Volunteer network organising ration and shelter support in flood-affected union councils (demo).', city: 'Dadu', province: 'Sindh' }
    d.orgs[addr('org2')] = { about: 'Women-led welfare group supporting families in Quetta (demo).', city: 'Quetta', province: 'Balochistan' }
  })

  const create = async (meta, milestones, objectionWindow = window) => {
    await send(ctx, 'org', 'createCampaign', [
      {
        fundingDeadline: BigInt(now + 14 * day),
        completionDeadline: BigInt(now + 60 * day),
        objectionWindow: BigInt(objectionWindow),
        metadataHash: keccak256(toHex(JSON.stringify(meta))),
        amounts: milestones.map((m) => parseEther(m.avax)),
        destinations: milestones.map((m) => addr(m.to)),
      },
    ])
    const id = Number(await read(ctx, 'campaignCount'))
    await ctx.store.update((d) => {
      d.campaigns[id] = { ...meta, milestones: milestones.map((m) => ({ title: m.title, description: m.description })) }
    })
    return id
  }

  const flood = await create(
    { title: 'Flood relief, Dadu (demo)', description: 'Ration bags and transport for flood-affected families in Dadu district. Demo data on a local test chain.', domain: 'flood', district: 'Dadu' },
    [
      { title: 'Buy 500 ration bags', description: 'Paid to the ration shop once the purchase receipt is submitted.', avax: '4', to: 'shop' },
      { title: 'Deliver to the village', description: 'Paid to the transport company after delivery photos.', avax: '6', to: 'transport' },
    ],
  )
  await send(ctx, 'donor1', 'donate', [BigInt(flood)], parseEther('3'))
  await send(ctx, 'donor2', 'donate', [BigInt(flood)], parseEther('2.5'))

  const ration = await create(
    { title: 'Ramadan ration packs (demo)', description: 'Monthly ration packs for families in Thar. Demo data on a local test chain.', domain: 'food', district: 'Tharparkar' },
    [
      { title: 'Purchase ration packs', avax: '2', to: 'shop' },
      { title: 'Distribution day', avax: '1', to: 'transport' },
    ],
    Math.max(window, 30 * 60),
  )
  await send(ctx, 'donor1', 'donate', [BigInt(ration)], parseEther('1.5'))
  await send(ctx, 'donor3', 'donate', [BigInt(ration)], parseEther('1.5'))
  const proofHash = keccak256(toHex('Invoice #RP-114 from the ration shop (demo)'))
  await send(ctx, 'org', 'submitProof', [BigInt(ration), proofHash])
  await ctx.store.update((d) => {
    d.proofs[`${ration}:0:1`] = { label: 'Invoice #RP-114 from the ration shop (demo)', note: null, fingerprintOf: 'label and note (keccak256)' }
  })
}
