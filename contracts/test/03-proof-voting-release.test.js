import { expect } from 'chai'
import {
  ethers, time, loadFixture, campaignFixture, fundedFixture, createCampaign,
  avax, proof, balance, passWindow, assertSolvent, DEMO_WINDOW, Status, Reason, MState,
} from './helpers.js'

describe('Submitting proof', () => {
  it('records the fingerprint, opens a round and snapshots donations (F2)', async () => {
    const f = await loadFixture(fundedFixture)
    const tx = f.amanat.connect(f.org).submitProof(f.id, proof('receipt-1'))
    await expect(tx).to.emit(f.amanat, 'ProofSubmitted')
    const m = await f.amanat.getMilestone(f.id, 0)
    expect(m.state).to.equal(MState.ProofSubmitted)
    expect(m.round).to.equal(1n)
    expect(m.proofHash).to.equal(proof('receipt-1'))
    expect(m.snapshotTotal).to.equal(avax(10))
  })

  it('only the campaign’s organisation may submit, with a real fingerprint', async () => {
    const f = await loadFixture(fundedFixture)
    await expect(f.amanat.connect(f.donorA).submitProof(f.id, proof('x'))).to.be.revertedWithCustomError(f.amanat, 'NotCampaignOrganisation')
    await expect(f.amanat.connect(f.org).submitProof(f.id, ethers.ZeroHash)).to.be.revertedWithCustomError(f.amanat, 'InvalidProof')
  })

  it('cannot submit again while a proof is under objection', async () => {
    const f = await loadFixture(fundedFixture)
    await f.amanat.connect(f.org).submitProof(f.id, proof('a'))
    await expect(f.amanat.connect(f.org).submitProof(f.id, proof('b'))).to.be.revertedWithCustomError(f.amanat, 'MilestoneNotAwaitingProof')
  })

  it('a suspended organisation cannot submit proof (Q6)', async () => {
    const f = await loadFixture(fundedFixture)
    await f.amanat.suspendOrg(f.org.address)
    await expect(f.amanat.connect(f.org).submitProof(f.id, proof('a'))).to.be.revertedWithCustomError(f.amanat, 'OrganisationNotApproved')
  })
})

describe('Voting to freeze (F2, F3)', () => {
  it('weights each vote by what the donor gave and freezes at exactly 30%', async () => {
    const f = await loadFixture(campaignFixture)
    await f.amanat.connect(f.donorA).donate(f.id, { value: avax(7) })
    await f.amanat.connect(f.donorB).donate(f.id, { value: avax(2) })
    await f.amanat.connect(f.donorC).donate(f.id, { value: avax(1) })
    await f.amanat.connect(f.org).submitProof(f.id, proof('receipt'))

    // 2 of 10 = 20%: not frozen.
    await expect(f.amanat.connect(f.donorB).voteToFreeze(f.id))
      .to.emit(f.amanat, 'VoteCast').withArgs(f.id, 0n, 1n, f.donorB.address, avax(2), avax(2))
      .and.not.to.emit(f.amanat, 'MilestoneFrozen')
    // +1 = 3 of 10 = exactly 30%: frozen.
    await expect(f.amanat.connect(f.donorC).voteToFreeze(f.id))
      .to.emit(f.amanat, 'MilestoneFrozen').withArgs(f.id, 0n, 1n)
    expect((await f.amanat.getMilestone(f.id, 0)).state).to.equal(MState.Frozen)
  })

  it('just under 30% does not freeze', async () => {
    const f = await loadFixture(campaignFixture)
    await f.amanat.connect(f.donorA).donate(f.id, { value: avax(10) - (avax(3) - 1n) })
    await f.amanat.connect(f.donorB).donate(f.id, { value: avax(3) - 1n })
    await f.amanat.connect(f.org).submitProof(f.id, proof('receipt'))
    await expect(f.amanat.connect(f.donorB).voteToFreeze(f.id)).to.not.emit(f.amanat, 'MilestoneFrozen')
  })

  it('a donor who gave after the proof cannot vote on it (F3)', async () => {
    const f = await loadFixture(campaignFixture)
    await f.amanat.connect(f.donorA).donate(f.id, { value: avax(5) })
    await f.amanat.connect(f.org).submitProof(f.id, proof('receipt'))
    await f.amanat.connect(f.donorB).donate(f.id, { value: avax(5) })
    expect(await f.amanat.voteWeight(f.id, f.donorB.address)).to.equal(0n)
    await expect(f.amanat.connect(f.donorB).voteToFreeze(f.id)).to.be.revertedWithCustomError(f.amanat, 'NotEligibleToVote')
  })

  it('later donations neither add to a voter’s weight nor move the threshold (F2 snapshot)', async () => {
    const f = await loadFixture(campaignFixture)
    await f.amanat.connect(f.donorA).donate(f.id, { value: avax(1) })
    await f.amanat.connect(f.donorB).donate(f.id, { value: avax(4) })
    await f.amanat.connect(f.org).submitProof(f.id, proof('receipt'))
    await f.amanat.connect(f.donorA).donate(f.id, { value: avax(5) })
    // Donor A's weight stays 1 (not 6); the threshold stays 30% of 5 = 1.5.
    expect(await f.amanat.voteWeight(f.id, f.donorA.address)).to.equal(avax(1))
    await expect(f.amanat.connect(f.donorA).voteToFreeze(f.id)).to.not.emit(f.amanat, 'MilestoneFrozen')
    expect((await f.amanat.getMilestone(f.id, 0)).snapshotTotal).to.equal(avax(5))
  })

  it('rejects non-donors, double votes and votes after the window', async () => {
    const f = await loadFixture(fundedFixture)
    await expect(f.amanat.connect(f.donorA).voteToFreeze(f.id)).to.be.revertedWithCustomError(f.amanat, 'NoProofPending')
    await f.amanat.connect(f.org).submitProof(f.id, proof('receipt'))
    await expect(f.amanat.connect(f.outsider).voteToFreeze(f.id)).to.be.revertedWithCustomError(f.amanat, 'NotEligibleToVote')
    await f.amanat.connect(f.donorB).voteToFreeze(f.id)
    await expect(f.amanat.connect(f.donorB).voteToFreeze(f.id)).to.be.revertedWithCustomError(f.amanat, 'AlreadyVoted')
    await passWindow()
    await expect(f.amanat.connect(f.donorA).voteToFreeze(f.id)).to.be.revertedWithCustomError(f.amanat, 'ObjectionWindowClosed')
  })
})

describe('Releasing milestones (F1, F5b)', () => {
  it('pays the fixed destination directly after the window; anyone may trigger it', async () => {
    const f = await loadFixture(fundedFixture)
    await f.amanat.connect(f.org).submitProof(f.id, proof('receipt'))
    await expect(f.amanat.connect(f.outsider).releaseMilestone(f.id)).to.be.revertedWithCustomError(f.amanat, 'ObjectionWindowOpen')
    await passWindow()
    const before = await balance(f.shop.address)
    await expect(f.amanat.connect(f.outsider).releaseMilestone(f.id))
      .to.emit(f.amanat, 'MilestoneReleased').withArgs(f.id, 0n, f.shop.address, avax(4), true)
    expect((await balance(f.shop.address)) - before).to.equal(avax(4))
    expect(await f.amanat.lockedBalance(f.id)).to.equal(avax(6))
    const c = await f.amanat.getCampaign(f.id)
    expect(c.released).to.equal(avax(4))
    expect(c.nextMilestone).to.equal(1n)
    await assertSolvent(f.amanat, expect)
  })

  it('releases milestones strictly in order and completes the campaign', async () => {
    const f = await loadFixture(fundedFixture)
    for (const step of [0, 1]) {
      await expect(f.amanat.connect(f.outsider).releaseMilestone(f.id)).to.be.revertedWithCustomError(f.amanat, 'NoProofPending')
      await f.amanat.connect(f.org).submitProof(f.id, proof(`step-${step}`))
      await passWindow()
      await f.amanat.releaseMilestone(f.id)
    }
    const c = await f.amanat.getCampaign(f.id)
    expect(c.status).to.equal(Status.Completed)
    expect(c.released).to.equal(avax(10))
    await expect(f.amanat.connect(f.org).submitProof(f.id, proof('extra'))).to.be.revertedWithCustomError(f.amanat, 'CampaignNotActive')
    await assertSolvent(f.amanat, expect)
  })

  it('emits CampaignCompleted with the final release', async () => {
    const f = await loadFixture(fundedFixture)
    await f.amanat.connect(f.org).submitProof(f.id, proof('a'))
    await passWindow()
    await f.amanat.releaseMilestone(f.id)
    await f.amanat.connect(f.org).submitProof(f.id, proof('b'))
    await passWindow()
    await expect(f.amanat.releaseMilestone(f.id)).to.emit(f.amanat, 'CampaignCompleted').withArgs(f.id)
  })

  it('proof and release both wait until enough money is locked (F5b, R1)', async () => {
    const f = await loadFixture(campaignFixture)
    await f.amanat.connect(f.donorA).donate(f.id, { value: avax(3) })
    await expect(f.amanat.connect(f.org).submitProof(f.id, proof('receipt')))
      .to.be.revertedWithCustomError(f.amanat, 'InsufficientLockedFunds').withArgs(avax(3), avax(4))
    await f.amanat.connect(f.donorB).donate(f.id, { value: avax(1) })
    await f.amanat.connect(f.org).submitProof(f.id, proof('receipt'))
    await passWindow()
    await expect(f.amanat.releaseMilestone(f.id)).to.emit(f.amanat, 'MilestoneReleased')
  })

  it('the second milestone also needs its own amount locked before proof (R1)', async () => {
    const f = await loadFixture(campaignFixture)
    await f.amanat.connect(f.donorA).donate(f.id, { value: avax(8) })
    await f.amanat.connect(f.org).submitProof(f.id, proof('a'))
    await passWindow()
    await f.amanat.releaseMilestone(f.id) // 4 released, 4 locked; milestone 2 needs 6
    await expect(f.amanat.connect(f.org).submitProof(f.id, proof('b')))
      .to.be.revertedWithCustomError(f.amanat, 'InsufficientLockedFunds').withArgs(avax(4), avax(6))
    await f.amanat.connect(f.donorB).donate(f.id, { value: avax(2) })
    await expect(f.amanat.connect(f.org).submitProof(f.id, proof('b'))).to.emit(f.amanat, 'ProofSubmitted')
  })

  it('a frozen milestone cannot be released, and nothing is released twice', async () => {
    const f = await loadFixture(fundedFixture)
    await f.amanat.connect(f.org).submitProof(f.id, proof('receipt'))
    await f.amanat.connect(f.donorA).voteToFreeze(f.id)
    await passWindow()
    await expect(f.amanat.releaseMilestone(f.id)).to.be.revertedWithCustomError(f.amanat, 'NoProofPending')

    const g = await loadFixture(fundedFixture)
    await g.amanat.connect(g.org).submitProof(g.id, proof('receipt'))
    await passWindow()
    await g.amanat.releaseMilestone(g.id)
    await expect(g.amanat.releaseMilestone(g.id)).to.be.revertedWithCustomError(g.amanat, 'NoProofPending')
  })

  it('releases pause while the organisation is suspended (Q6) and resume after reinstatement', async () => {
    const f = await loadFixture(fundedFixture)
    await f.amanat.connect(f.org).submitProof(f.id, proof('receipt'))
    await passWindow()
    await f.amanat.suspendOrg(f.org.address)
    await expect(f.amanat.releaseMilestone(f.id)).to.be.revertedWithCustomError(f.amanat, 'OrganisationNotApproved')
    // Donors keep their protections while suspended: the organisation can still cancel.
    await f.amanat.approveOrg(f.org.address)
    await expect(f.amanat.releaseMilestone(f.id)).to.emit(f.amanat, 'MilestoneReleased')
  })

  it('a destination that rejects AVAX is credited instead, and can withdraw later', async () => {
    const f = await loadFixture(campaignFixture)
    const receiver = await ethers.deployContract('RejectingReceiver')
    const id = await createCampaign(f, { amounts: [avax(2)], destinations: [await receiver.getAddress()] })
    await f.amanat.connect(f.donorA).donate(id, { value: avax(2) })
    await f.amanat.connect(f.org).submitProof(id, proof('receipt'))
    await passWindow()
    await expect(f.amanat.releaseMilestone(id))
      .to.emit(f.amanat, 'MilestoneReleased').withArgs(id, 0n, await receiver.getAddress(), avax(2), false)
    expect(await f.amanat.creditOf(await receiver.getAddress())).to.equal(avax(2))
    expect((await f.amanat.getCampaign(id)).status).to.equal(Status.Completed)
    await assertSolvent(f.amanat, expect)

    // Still rejecting: the withdrawal fails and the credit is kept.
    await expect(receiver.withdrawFrom(await f.amanat.getAddress())).to.be.revertedWithCustomError(f.amanat, 'TransferFailed')
    expect(await f.amanat.creditOf(await receiver.getAddress())).to.equal(avax(2))
    await receiver.setAccept(true)
    await expect(receiver.withdrawFrom(await f.amanat.getAddress()))
      .to.emit(f.amanat, 'CreditWithdrawn').withArgs(await receiver.getAddress(), avax(2))
    expect(await balance(await receiver.getAddress())).to.equal(avax(2))
    await expect(f.amanat.connect(f.outsider).withdrawCredit()).to.be.revertedWithCustomError(f.amanat, 'NothingToClaim')
    await assertSolvent(f.amanat, expect)
  })
})

describe('Freezing twice (G3, Q1, Q2)', () => {
  it('after one freeze the organisation may submit new proof once, opening a new round', async () => {
    const f = await loadFixture(fundedFixture)
    await f.amanat.connect(f.org).submitProof(f.id, proof('blurry'))
    await f.amanat.connect(f.donorA).voteToFreeze(f.id)
    await expect(f.amanat.connect(f.org).submitProof(f.id, proof('clear'))).to.emit(f.amanat, 'ProofSubmitted')
    const m = await f.amanat.getMilestone(f.id, 0)
    expect(m.round).to.equal(2n)
    expect(m.freezeVotes).to.equal(0n)
    // Votes are counted per round: donor A may vote again.
    expect(await f.amanat.hasVoted(f.id, 0, 2, f.donorA.address)).to.equal(false)
    await passWindow()
    await expect(f.amanat.releaseMilestone(f.id)).to.emit(f.amanat, 'MilestoneReleased')
  })

  it('a second freeze of the same milestone makes the campaign refundable automatically', async () => {
    const f = await loadFixture(fundedFixture)
    await f.amanat.connect(f.org).submitProof(f.id, proof('first'))
    await f.amanat.connect(f.donorA).voteToFreeze(f.id)
    await f.amanat.connect(f.org).submitProof(f.id, proof('second'))
    await expect(f.amanat.connect(f.donorA).voteToFreeze(f.id))
      .to.emit(f.amanat, 'MilestoneFrozen').withArgs(f.id, 0n, 2n)
      .and.to.emit(f.amanat, 'CampaignRefundable').withArgs(f.id, Reason.SecondFreeze, avax(10))
    expect((await f.amanat.getCampaign(f.id)).status).to.equal(Status.Refundable)
    await expect(f.amanat.connect(f.org).submitProof(f.id, proof('third'))).to.be.revertedWithCustomError(f.amanat, 'CampaignNotActive')
  })

  it('single freezes on two different milestones do not make it refundable (Q1)', async () => {
    const f = await loadFixture(fundedFixture)
    await f.amanat.connect(f.org).submitProof(f.id, proof('m0-a'))
    await f.amanat.connect(f.donorA).voteToFreeze(f.id)
    await f.amanat.connect(f.org).submitProof(f.id, proof('m0-b'))
    await passWindow()
    await f.amanat.releaseMilestone(f.id)
    await f.amanat.connect(f.org).submitProof(f.id, proof('m1-a'))
    await expect(f.amanat.connect(f.donorA).voteToFreeze(f.id)).to.emit(f.amanat, 'MilestoneFrozen').withArgs(f.id, 1n, 1n)
    expect((await f.amanat.getCampaign(f.id)).status).to.equal(Status.Active)
  })

  it('the snapshot for a resubmitted proof includes donors who gave in between (F3)', async () => {
    const f = await loadFixture(campaignFixture)
    await f.amanat.connect(f.donorA).donate(f.id, { value: avax(4) })
    await f.amanat.connect(f.org).submitProof(f.id, proof('first'))
    await f.amanat.connect(f.donorA).voteToFreeze(f.id)
    await f.amanat.connect(f.donorB).donate(f.id, { value: avax(6) })
    await f.amanat.connect(f.org).submitProof(f.id, proof('second'))
    expect(await f.amanat.voteWeight(f.id, f.donorB.address)).to.equal(avax(6))
    expect((await f.amanat.getMilestone(f.id, 0)).snapshotTotal).to.equal(avax(10))
  })
})

describe('Objection windows longer than the minimum (F4)', () => {
  it('uses the campaign’s own window', async () => {
    const f = await loadFixture(campaignFixture)
    const id = await createCampaign(f, { objectionWindow: DEMO_WINDOW * 3n })
    await f.amanat.connect(f.donorA).donate(id, { value: avax(10) })
    await f.amanat.connect(f.org).submitProof(id, proof('receipt'))
    await time.increase(DEMO_WINDOW)
    await expect(f.amanat.releaseMilestone(id)).to.be.revertedWithCustomError(f.amanat, 'ObjectionWindowOpen')
    await time.increase(DEMO_WINDOW * 2n)
    await expect(f.amanat.releaseMilestone(id)).to.emit(f.amanat, 'MilestoneReleased')
  })
})

describe('Proof before funding is blocked (R1)', () => {
  // Without R1, a proof submitted before donations arrived would snapshot zero, so the
  // donors whose money later paid for it could never object.
  it('rejects a proof while nothing is donated, so every paying donor can vote', async () => {
    const f = await loadFixture(campaignFixture)
    await expect(f.amanat.connect(f.org).submitProof(f.id, proof('early')))
      .to.be.revertedWithCustomError(f.amanat, 'InsufficientLockedFunds').withArgs(0n, avax(4))
    await f.amanat.connect(f.donorA).donate(f.id, { value: avax(4) })
    await f.amanat.connect(f.org).submitProof(f.id, proof('on time'))
    expect((await f.amanat.getMilestone(f.id, 0)).snapshotTotal).to.equal(avax(4))
    await expect(f.amanat.connect(f.donorA).voteToFreeze(f.id)).to.emit(f.amanat, 'MilestoneFrozen')
  })
})
