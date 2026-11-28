import { expect } from 'chai'
import {
  ethers, time, loadFixture, campaignFixture, fundedFixture, createCampaign,
  avax, proof, balance, feeOf, passWindow, assertSolvent, DAY, Status, Reason,
} from './helpers.js'

/**
 * The Rs 1,000 example from BACKEND_CONTEXT.md §9, at 1 AVAX = Rs 100:
 * one donor gives Rs 1,000 (10 AVAX). Rs 600 (6 AVAX) is released to the shop.
 * The next milestone is frozen twice. Only the Rs 400 still locked can be refunded.
 */
async function rs1000Fixture() {
  const f = await campaignFixture()
  const id = await createCampaign(f, { amounts: [avax(6), avax(4)], destinations: [f.shop.address, f.transport.address] })
  await f.amanat.connect(f.donorA).donate(id, { value: avax(10) })
  await f.amanat.connect(f.org).submitProof(id, proof('ration receipt'))
  await passWindow()
  await f.amanat.releaseMilestone(id) // Rs 600 to the shop
  await f.amanat.connect(f.org).submitProof(id, proof('delivery photos'))
  await f.amanat.connect(f.donorA).voteToFreeze(id)
  await f.amanat.connect(f.org).submitProof(id, proof('more photos'))
  await f.amanat.connect(f.donorA).voteToFreeze(id) // second freeze → refundable
  return { ...f, rsId: id }
}

describe('The Rs 1,000 example (F6c)', () => {
  it('refunds the Rs 400 still locked; the Rs 600 paid to the shop stays paid', async () => {
    const f = await loadFixture(rs1000Fixture)
    const c = await f.amanat.getCampaign(f.rsId)
    expect(c.status).to.equal(Status.Refundable)
    expect(c.refundReason).to.equal(Reason.SecondFreeze)
    expect(c.released).to.equal(avax(6))
    expect(c.refundPool).to.equal(avax(4))
    expect(await f.amanat.claimableRefund(f.rsId, f.donorA.address)).to.equal(avax(4))

    const before = await balance(f.donorA.address)
    const fee = await feeOf(f.amanat.connect(f.donorA).claimRefund(f.rsId))
    expect((await balance(f.donorA.address)) + fee - before).to.equal(avax(4))
    await assertSolvent(f.amanat, expect)
  })

  it('money recovered later through the courts goes back to the donor through the contract (F7)', async () => {
    const f = await loadFixture(rs1000Fixture)
    await f.amanat.connect(f.donorA).claimRefund(f.rsId)
    // Anyone may deposit the recovered Rs 600; the team wallet never holds it.
    await expect(f.amanat.connect(f.outsider).depositRecovery(f.rsId, { value: avax(6) }))
      .to.emit(f.amanat, 'RecoveryDeposited').withArgs(f.rsId, f.outsider.address, avax(6))
    expect(await f.amanat.claimableRefund(f.rsId, f.donorA.address)).to.equal(avax(6))
    await expect(f.amanat.connect(f.donorA).claimRefund(f.rsId)).to.emit(f.amanat, 'Refunded').withArgs(f.rsId, f.donorA.address, avax(6))
    expect(await f.amanat.refundedTo(f.rsId, f.donorA.address)).to.equal(avax(10))
    await assertSolvent(f.amanat, expect)
  })
})

describe('Proportional refunds (F6)', () => {
  it('splits the remaining locked balance by contribution', async () => {
    const f = await loadFixture(fundedFixture) // A 7.5, B 2.5 of 10
    await f.amanat.connect(f.org).submitProof(f.id, proof('a'))
    await passWindow()
    await f.amanat.releaseMilestone(f.id) // 4 released, 6 locked
    await f.amanat.connect(f.org).submitProof(f.id, proof('b'))
    await f.amanat.connect(f.donorA).voteToFreeze(f.id)
    await f.amanat.connect(f.org).submitProof(f.id, proof('c'))
    await f.amanat.connect(f.donorA).voteToFreeze(f.id)

    expect(await f.amanat.claimableRefund(f.id, f.donorA.address)).to.equal(avax(4.5)) // 75% of 6
    expect(await f.amanat.claimableRefund(f.id, f.donorB.address)).to.equal(avax(1.5)) // 25% of 6
    await f.amanat.connect(f.donorA).claimRefund(f.id)
    await f.amanat.connect(f.donorB).claimRefund(f.id)
    const c = await f.amanat.getCampaign(f.id)
    expect(c.refundClaimed).to.equal(avax(6))
    await assertSolvent(f.amanat, expect)
  })

  it('refunds everything after a cancellation before any release (G4)', async () => {
    const f = await loadFixture(fundedFixture)
    await f.amanat.connect(f.org).cancelCampaign(f.id)
    expect(await f.amanat.claimableRefund(f.id, f.donorA.address)).to.equal(avax(7.5))
    expect(await f.amanat.claimableRefund(f.id, f.donorB.address)).to.equal(avax(2.5))
  })

  it('an organisation cannot cancel once anything is released', async () => {
    const f = await loadFixture(fundedFixture)
    await f.amanat.connect(f.org).submitProof(f.id, proof('a'))
    await passWindow()
    await f.amanat.releaseMilestone(f.id)
    await expect(f.amanat.connect(f.org).cancelCampaign(f.id)).to.be.revertedWithCustomError(f.amanat, 'FundsAlreadyReleased')
  })

  it('rounds down, leaving dust in the contract rather than overpaying', async () => {
    const f = await loadFixture(campaignFixture)
    const id = await createCampaign(f, { amounts: [10n], destinations: [f.shop.address] })
    await f.amanat.connect(f.donorA).donate(id, { value: 3n })
    await f.amanat.connect(f.donorB).donate(id, { value: 3n })
    await f.amanat.connect(f.donorC).donate(id, { value: 3n })
    await f.amanat.connect(f.org).cancelCampaign(id)
    await f.amanat.connect(f.outsider).depositRecovery(id, { value: 1n }) // pool 10 split three ways
    for (const d of [f.donorA, f.donorB, f.donorC]) {
      expect(await f.amanat.claimableRefund(id, d.address)).to.equal(3n)
      await f.amanat.connect(d).claimRefund(id)
    }
    const c = await f.amanat.getCampaign(id)
    expect(c.refundPool - c.refundClaimed).to.equal(1n)
    await assertSolvent(f.amanat, expect)
  })
})

describe('Deadlines (F5c, Q3)', () => {
  it('a campaign that misses its goal by the funding deadline becomes refundable', async () => {
    const f = await loadFixture(campaignFixture)
    await f.amanat.connect(f.donorA).donate(f.id, { value: avax(5) })
    expect(await f.amanat.claimableRefund(f.id, f.donorA.address)).to.equal(0n)
    await time.increase(7n * DAY + 1n)
    // Visible before anyone applies it…
    const [status, reason] = await f.amanat.effectiveStatus(f.id)
    expect(status).to.equal(Status.Refundable)
    expect(reason).to.equal(Reason.GoalNotMet)
    expect(await f.amanat.claimableRefund(f.id, f.donorA.address)).to.equal(avax(5))
    // …and claiming applies it.
    await expect(f.amanat.connect(f.donorA).claimRefund(f.id))
      .to.emit(f.amanat, 'CampaignRefundable').withArgs(f.id, Reason.GoalNotMet, avax(5))
      .and.to.emit(f.amanat, 'Refunded').withArgs(f.id, f.donorA.address, avax(5))
  })

  it('partial releases before a missed goal are not refunded; the rest is (F5b + F5c)', async () => {
    const f = await loadFixture(campaignFixture)
    await f.amanat.connect(f.donorA).donate(f.id, { value: avax(5) })
    await f.amanat.connect(f.org).submitProof(f.id, proof('a'))
    await passWindow()
    await f.amanat.releaseMilestone(f.id) // 4 to the shop
    await time.increase(7n * DAY)
    await expect(f.amanat.releaseMilestone(f.id)).to.be.revertedWithCustomError(f.amanat, 'CampaignNotActive')
    await f.amanat.checkDeadlines(f.id)
    expect((await f.amanat.getCampaign(f.id)).refundPool).to.equal(avax(1))
  })

  it('a funded campaign that stalls past its completion deadline becomes refundable (Q3)', async () => {
    const f = await loadFixture(fundedFixture)
    await f.amanat.connect(f.org).submitProof(f.id, proof('a'))
    await passWindow()
    await f.amanat.releaseMilestone(f.id) // 4 released, then the organisation stops
    await time.increase(30n * DAY)
    await expect(f.amanat.checkDeadlines(f.id))
      .to.emit(f.amanat, 'CampaignRefundable').withArgs(f.id, Reason.CompletionDeadlinePassed, avax(6))
    expect(await f.amanat.claimableRefund(f.id, f.donorA.address)).to.equal(avax(4.5))
  })

  it('a milestone frozen once and never resubmitted is refunded after the completion deadline (Q3)', async () => {
    const f = await loadFixture(fundedFixture)
    await f.amanat.connect(f.org).submitProof(f.id, proof('a'))
    await f.amanat.connect(f.donorA).voteToFreeze(f.id)
    await time.increase(30n * DAY + 1n)
    await expect(f.amanat.connect(f.org).submitProof(f.id, proof('late'))).to.be.revertedWithCustomError(f.amanat, 'CampaignNotActive')
    await f.amanat.connect(f.donorB).claimRefund(f.id)
    expect(await f.amanat.refundedTo(f.id, f.donorB.address)).to.equal(avax(2.5))
  })

  it('a completed campaign is never made refundable by a deadline', async () => {
    const f = await loadFixture(fundedFixture)
    for (const s of ['a', 'b']) {
      await f.amanat.connect(f.org).submitProof(f.id, proof(s))
      await passWindow()
      await f.amanat.releaseMilestone(f.id)
    }
    await time.increase(60n * DAY)
    await f.amanat.checkDeadlines(f.id)
    expect((await f.amanat.getCampaign(f.id)).status).to.equal(Status.Completed)
  })
})

describe('Refund failures', () => {
  it('rejects claims on active campaigns, by non-donors, and repeated claims', async () => {
    const f = await loadFixture(fundedFixture)
    await expect(f.amanat.connect(f.donorA).claimRefund(f.id)).to.be.revertedWithCustomError(f.amanat, 'NotRefundable')
    await f.amanat.connect(f.org).cancelCampaign(f.id)
    await expect(f.amanat.connect(f.outsider).claimRefund(f.id)).to.be.revertedWithCustomError(f.amanat, 'NothingToClaim')
    await f.amanat.connect(f.donorA).claimRefund(f.id)
    await expect(f.amanat.connect(f.donorA).claimRefund(f.id)).to.be.revertedWithCustomError(f.amanat, 'NothingToClaim')
  })

  it('a donor contract cannot claim twice by re-entering (reentrancy guard)', async () => {
    const f = await loadFixture(campaignFixture)
    const attacker = await ethers.deployContract('ReentrantDonor', [await f.amanat.getAddress()])
    await attacker.donate(f.id, { value: avax(5) })
    await f.amanat.connect(f.donorA).donate(f.id, { value: avax(5) })
    await f.amanat.connect(f.org).cancelCampaign(f.id)
    await attacker.claim()
    expect(await attacker.reentryAttempts()).to.equal(1n)
    expect(await attacker.reentrySucceeded()).to.equal(false)
    expect(await balance(await attacker.getAddress())).to.equal(avax(5))
    expect(await f.amanat.claimableRefund(f.id, f.donorA.address)).to.equal(avax(5))
    await assertSolvent(f.amanat, expect)
  })
})

describe('Recovered funds (F7, Q4)', () => {
  it('a completed campaign accepts recoveries, claimable pro rata', async () => {
    const f = await loadFixture(fundedFixture)
    for (const s of ['a', 'b']) {
      await f.amanat.connect(f.org).submitProof(f.id, proof(s))
      await passWindow()
      await f.amanat.releaseMilestone(f.id)
    }
    await expect(f.amanat.connect(f.donorA).claimRefund(f.id)).to.be.revertedWithCustomError(f.amanat, 'NothingToClaim')
    await f.amanat.connect(f.outsider).depositRecovery(f.id, { value: avax(2) })
    expect(await f.amanat.claimableRefund(f.id, f.donorA.address)).to.equal(avax(1.5))
    expect(await f.amanat.claimableRefund(f.id, f.donorB.address)).to.equal(avax(0.5))
    await assertSolvent(f.amanat, expect)
  })

  it('active campaigns, campaigns with no donations, and empty deposits are rejected', async () => {
    const f = await loadFixture(fundedFixture)
    await expect(f.amanat.depositRecovery(f.id, { value: avax(1) })).to.be.revertedWithCustomError(f.amanat, 'RecoveryNotAccepted')
    const empty = await createCampaign(f)
    await f.amanat.connect(f.org).cancelCampaign(empty)
    await expect(f.amanat.depositRecovery(empty, { value: avax(1) })).to.be.revertedWithCustomError(f.amanat, 'RecoveryNotAccepted')
    await f.amanat.connect(f.org).cancelCampaign(f.id)
    await expect(f.amanat.depositRecovery(f.id, { value: 0n })).to.be.revertedWithCustomError(f.amanat, 'ZeroDeposit')
  })
})
