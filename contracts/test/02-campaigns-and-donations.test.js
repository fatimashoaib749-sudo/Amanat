import { expect } from 'chai'
import {
  ethers, time, loadFixture, deployFixture, campaignFixture, fundedFixture, campaignParams, createCampaign,
  avax, balance, assertSolvent, DAY, DEMO_WINDOW, Status, Reason,
} from './helpers.js'

describe('Creating campaigns', () => {
  it('stores goal = sum of milestones, fixed destinations and the deployment rules', async () => {
    const f = await loadFixture(deployFixture)
    const p = await campaignParams(f)
    await expect(f.amanat.connect(f.org).createCampaign(p))
      .to.emit(f.amanat, 'CampaignCreated')
      .withArgs(1n, f.org.address, avax(10), p.fundingDeadline, p.completionDeadline, DEMO_WINDOW, 3000n, p.metadataHash)
      .and.to.emit(f.amanat, 'MilestoneDefined').withArgs(1n, 0n, avax(4), f.shop.address)
    const c = await f.amanat.getCampaign(1)
    expect(c.goal).to.equal(avax(10))
    expect(c.milestoneCount).to.equal(2n)
    expect(c.freezeThresholdBps).to.equal(3000n)
    expect((await f.amanat.getMilestone(1, 1)).destination).to.equal(f.transport.address)
  })

  it('allows a longer objection window but never a shorter one (F4)', async () => {
    const f = await loadFixture(deployFixture)
    await createCampaign(f, { objectionWindow: DEMO_WINDOW * 10n })
    expect((await f.amanat.getCampaign(1)).objectionWindow).to.equal(DEMO_WINDOW * 10n)
    await expect(createCampaign(f, { objectionWindow: DEMO_WINDOW - 1n })).to.be.revertedWithCustomError(f.amanat, 'InvalidObjectionWindow')
    await expect(createCampaign(f, { objectionWindow: 366n * DAY })).to.be.revertedWithCustomError(f.amanat, 'InvalidObjectionWindow')
  })

  it('rejects bad milestones and destinations (G6, Q8)', async () => {
    const f = await loadFixture(deployFixture)
    const self = await f.amanat.getAddress()
    await expect(createCampaign(f, { amounts: [], destinations: [] })).to.be.revertedWithCustomError(f.amanat, 'InvalidMilestoneCount')
    await expect(createCampaign(f, { amounts: [avax(1)], destinations: [] })).to.be.revertedWithCustomError(f.amanat, 'InvalidMilestoneCount')
    const many = Array.from({ length: 21 }, () => avax(1))
    await expect(createCampaign(f, { amounts: many, destinations: many.map(() => f.shop.address) })).to.be.revertedWithCustomError(f.amanat, 'InvalidMilestoneCount')
    await expect(createCampaign(f, { amounts: [avax(1), 0n] })).to.be.revertedWithCustomError(f.amanat, 'InvalidMilestoneAmount').withArgs(1n)
    await expect(createCampaign(f, { destinations: [ethers.ZeroAddress, f.shop.address] })).to.be.revertedWithCustomError(f.amanat, 'InvalidDestination').withArgs(0n)
    await expect(createCampaign(f, { destinations: [f.shop.address, f.org.address] })).to.be.revertedWithCustomError(f.amanat, 'InvalidDestination').withArgs(1n)
    await expect(createCampaign(f, { destinations: [self, f.shop.address] })).to.be.revertedWithCustomError(f.amanat, 'InvalidDestination').withArgs(0n)
  })

  it('rejects deadlines in the past, out of order or too far ahead (F5c, Q3)', async () => {
    const f = await loadFixture(deployFixture)
    const now = BigInt(await time.latest())
    await expect(createCampaign(f, { fundingDeadline: now })).to.be.revertedWithCustomError(f.amanat, 'InvalidDeadlines')
    await expect(createCampaign(f, { fundingDeadline: now + 10n * DAY, completionDeadline: now + 9n * DAY })).to.be.revertedWithCustomError(f.amanat, 'InvalidDeadlines')
    await expect(createCampaign(f, { completionDeadline: now + 731n * DAY })).to.be.revertedWithCustomError(f.amanat, 'InvalidDeadlines')
    // Funding and completion deadlines may be the same moment.
    await createCampaign(f, { fundingDeadline: now + 5n * DAY, completionDeadline: now + 5n * DAY })
  })
})

describe('Donating (F5a, Q5, G5)', () => {
  it('locks the donation in the contract and records the donor', async () => {
    const f = await loadFixture(campaignFixture)
    await expect(f.amanat.connect(f.donorA).donate(f.id, { value: avax(3) }))
      .to.emit(f.amanat, 'Donated').withArgs(f.id, f.donorA.address, avax(3), avax(3))
    await f.amanat.connect(f.donorA).donate(f.id, { value: avax(1) })
    expect(await f.amanat.contributionOf(f.id, f.donorA.address)).to.equal(avax(4))
    expect(await f.amanat.lockedBalance(f.id)).to.equal(avax(4))
    expect(await balance(await f.amanat.getAddress())).to.equal(avax(4))
    await assertSolvent(f.amanat, expect)
  })

  it('accepts any amount above zero (no minimum, F11)', async () => {
    const f = await loadFixture(campaignFixture)
    await expect(f.amanat.connect(f.donorA).donate(f.id, { value: 1n })).to.emit(f.amanat, 'Donated')
    await expect(f.amanat.connect(f.donorA).donate(f.id, { value: 0n })).to.be.revertedWithCustomError(f.amanat, 'ZeroDonation')
  })

  it('rejects a donation that would pass the goal and reports the remainder (Q5)', async () => {
    const f = await loadFixture(campaignFixture)
    await f.amanat.connect(f.donorA).donate(f.id, { value: avax(9) })
    await expect(f.amanat.connect(f.donorB).donate(f.id, { value: avax(2) }))
      .to.be.revertedWithCustomError(f.amanat, 'ExceedsGoal').withArgs(avax(1))
    await f.amanat.connect(f.donorB).donate(f.id, { value: avax(1) })
    // Goal reached: everything further is rejected (F5a).
    await expect(f.amanat.connect(f.donorC).donate(f.id, { value: 1n }))
      .to.be.revertedWithCustomError(f.amanat, 'ExceedsGoal').withArgs(0n)
  })

  it('rejects donations after the funding deadline', async () => {
    const f = await loadFixture(campaignFixture)
    await time.increase(7n * DAY + 1n)
    await expect(f.amanat.connect(f.donorA).donate(f.id, { value: avax(1) })).to.be.revertedWithCustomError(f.amanat, 'FundingClosed')
  })

  it('rejects donations to unknown, cancelled or suspended-organisation campaigns (G5)', async () => {
    const f = await loadFixture(campaignFixture)
    await expect(f.amanat.connect(f.donorA).donate(99, { value: avax(1) })).to.be.revertedWithCustomError(f.amanat, 'UnknownCampaign')
    await f.amanat.suspendOrg(f.org.address)
    await expect(f.amanat.connect(f.donorA).donate(f.id, { value: avax(1) })).to.be.revertedWithCustomError(f.amanat, 'OrganisationNotApproved')
    await f.amanat.approveOrg(f.org.address)
    await f.amanat.connect(f.org).cancelCampaign(f.id)
    await expect(f.amanat.connect(f.donorA).donate(f.id, { value: avax(1) })).to.be.revertedWithCustomError(f.amanat, 'CampaignNotActive')
  })

  it('keeps each campaign’s money separate', async () => {
    const f = await loadFixture(fundedFixture)
    const id2 = await createCampaign(f, { amounts: [avax(2)], destinations: [f.shop.address] })
    await f.amanat.connect(f.donorC).donate(id2, { value: avax(2) })
    expect(await f.amanat.lockedBalance(f.id)).to.equal(avax(10))
    expect(await f.amanat.lockedBalance(id2)).to.equal(avax(2))
    expect(await f.amanat.contributionOf(id2, f.donorA.address)).to.equal(0n)
    await assertSolvent(f.amanat, expect)
  })
})

describe('Cancelling (G4)', () => {
  it('the organisation may cancel before any release; everything locked becomes refundable', async () => {
    const f = await loadFixture(fundedFixture)
    await expect(f.amanat.connect(f.org).cancelCampaign(f.id))
      .to.emit(f.amanat, 'CampaignCancelled').withArgs(f.id)
      .and.to.emit(f.amanat, 'CampaignRefundable').withArgs(f.id, Reason.Cancelled, avax(10))
    const c = await f.amanat.getCampaign(f.id)
    expect(c.status).to.equal(Status.Refundable)
    expect(await f.amanat.lockedBalance(f.id)).to.equal(0n)
  })

  it('only the campaign’s organisation may cancel, and only once', async () => {
    const f = await loadFixture(fundedFixture)
    await expect(f.amanat.connect(f.donorA).cancelCampaign(f.id)).to.be.revertedWithCustomError(f.amanat, 'NotCampaignOrganisation')
    await f.amanat.connect(f.org).cancelCampaign(f.id)
    await expect(f.amanat.connect(f.org).cancelCampaign(f.id)).to.be.revertedWithCustomError(f.amanat, 'CampaignNotActive')
  })
})
