import { network } from 'hardhat'

// One simulated chain shared by every test file. loadFixture() snapshots and
// restores it, so each test starts from exactly the same state.
export const { ethers, networkHelpers } = await network.create()
export const { time, loadFixture } = networkHelpers

export const DEMO_WINDOW = 120n // 2 minutes (F4 demo value)
export const PROD_WINDOW = 48n * 60n * 60n // 48 hours (F4 production value)
export const THRESHOLD_BPS = 3000n // 30% (F2)
export const DAY = 24n * 60n * 60n

export const avax = (n) => ethers.parseEther(String(n))
export const proof = (label) => ethers.id(`evidence:${label}`)

export const Status = { Active: 0n, Completed: 1n, Refundable: 2n }
export const Reason = { None: 0n, Cancelled: 1n, SecondFreeze: 2n, GoalNotMet: 3n, CompletionDeadlinePassed: 4n }
export const MState = { Pending: 0n, ProofSubmitted: 1n, Frozen: 2n, Released: 3n }
export const Org = { None: 0n, Pending: 1n, Approved: 2n, Suspended: 3n }

/** A demo deployment with one approved organisation. */
export async function deployFixture() {
  const [admin, org, org2, donorA, donorB, donorC, shop, transport, outsider] = await ethers.getSigners()
  const amanat = await ethers.deployContract('Amanat', [admin.address, DEMO_WINDOW, THRESHOLD_BPS])
  await amanat.connect(org).registerOrg('Dadu Riverbank Trust', 'ipfs://org-profile')
  await amanat.approveOrg(org.address)
  return { amanat, admin, org, org2, donorA, donorB, donorC, shop, transport, outsider }
}

/** Campaign parameters: two milestones, 4 AVAX to the shop then 6 AVAX to transport (goal 10). */
export async function campaignParams(f, overrides = {}) {
  const now = BigInt(await time.latest())
  return {
    fundingDeadline: now + 7n * DAY,
    completionDeadline: now + 30n * DAY,
    objectionWindow: DEMO_WINDOW,
    metadataHash: ethers.id('Flood relief, Dadu'),
    amounts: [avax(4), avax(6)],
    destinations: [f.shop.address, f.transport.address],
    ...overrides,
  }
}

export async function createCampaign(f, overrides = {}, signer = f.org) {
  await f.amanat.connect(signer).createCampaign(await campaignParams(f, overrides))
  return await f.amanat.campaignCount()
}

/** Deploys, then creates the standard campaign. */
export async function campaignFixture() {
  const f = await deployFixture()
  const id = await createCampaign(f)
  return { ...f, id }
}

/** Standard campaign fully funded: donor A 7.5 AVAX, donor B 2.5 AVAX. */
export async function fundedFixture() {
  const f = await campaignFixture()
  await f.amanat.connect(f.donorA).donate(f.id, { value: avax(7.5) })
  await f.amanat.connect(f.donorB).donate(f.id, { value: avax(2.5) })
  return f
}

export async function passWindow(window = DEMO_WINDOW) {
  await time.increase(window)
}

export async function balance(addr) {
  return ethers.provider.getBalance(addr)
}

/** Sends a transaction and returns the gas fee the sender paid. */
export async function feeOf(txPromise) {
  const receipt = await (await txPromise).wait()
  return receipt.fee
}

/**
 * Solvency check: the contract must hold exactly what it owes.
 * Owed = locked funds of active campaigns + unclaimed refund pools + destination credits.
 */
export async function assertSolvent(amanat, expect) {
  const count = await amanat.campaignCount()
  let owed = await amanat.totalCredits()
  for (let id = 1n; id <= count; id++) {
    const c = await amanat.getCampaign(id)
    if (c.status === Status.Active) owed += c.totalDonated - c.released
    owed += c.refundPool - c.refundClaimed
  }
  expect(await balance(await amanat.getAddress())).to.equal(owed)
}
