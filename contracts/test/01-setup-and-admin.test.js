import { expect } from 'chai'
import { ethers, loadFixture, deployFixture, fundedFixture, createCampaign, avax, DEMO_WINDOW, PROD_WINDOW, THRESHOLD_BPS, Org } from './helpers.js'

describe('Deployment rules (G2)', () => {
  it('fixes the minimum window and threshold at deployment', async () => {
    const { amanat } = await loadFixture(deployFixture)
    expect(await amanat.minObjectionWindow()).to.equal(DEMO_WINDOW)
    expect(await amanat.freezeThresholdBps()).to.equal(THRESHOLD_BPS)
  })

  it('supports a production deployment with a 48-hour minimum', async () => {
    const [admin] = await ethers.getSigners()
    const prod = await ethers.deployContract('Amanat', [admin.address, PROD_WINDOW, THRESHOLD_BPS])
    expect(await prod.minObjectionWindow()).to.equal(PROD_WINDOW)
  })

  it('rejects impossible rule values', async () => {
    const [admin] = await ethers.getSigners()
    const factory = await ethers.getContractFactory('Amanat')
    await expect(ethers.deployContract('Amanat', [admin.address, 0, THRESHOLD_BPS])).to.be.revertedWithCustomError(factory, 'InvalidRules')
    await expect(ethers.deployContract('Amanat', [admin.address, DEMO_WINDOW, 0])).to.be.revertedWithCustomError(factory, 'InvalidRules')
    await expect(ethers.deployContract('Amanat', [admin.address, DEMO_WINDOW, 10001])).to.be.revertedWithCustomError(factory, 'InvalidRules')
  })

  it('has no function that changes rules after deployment', async () => {
    const { amanat } = await loadFixture(deployFixture)
    const names = amanat.interface.fragments.filter((f) => f.type === 'function').map((f) => f.name)
    for (const forbidden of ['setFreezeThreshold', 'setObjectionWindow', 'setRules', 'upgradeTo', 'upgradeToAndCall']) {
      expect(names).to.not.include(forbidden)
    }
  })
})

describe('Admin powers are limited (G1, Q2, Q7)', () => {
  it('exposes exactly the approved admin functions and nothing that moves funds', async () => {
    const { amanat, outsider } = await loadFixture(deployFixture)
    // Every state-changing function an outsider can't call must be in this list.
    const adminOnly = ['approveOrg', 'suspendOrg', 'pause', 'unpause', 'transferOwnership', 'renounceOwnership']
    const writes = amanat.interface.fragments.filter((f) => f.type === 'function' && !f.constant).map((f) => f.name)
    for (const name of writes) {
      if (adminOnly.includes(name)) continue
      // Non-admin functions exist for donors, organisations, destinations or anyone; none take funds for the admin.
      expect(['registerOrg', 'createCampaign', 'cancelCampaign', 'checkDeadlines', 'donate', 'submitProof', 'voteToFreeze', 'releaseMilestone', 'withdrawCredit', 'claimRefund', 'depositRecovery', 'acceptOwnership']).to.include(name)
    }
    await expect(amanat.connect(outsider).pause()).to.be.revertedWithCustomError(amanat, 'OwnableUnauthorizedAccount')
    await expect(amanat.connect(outsider).approveOrg(outsider.address)).to.be.revertedWithCustomError(amanat, 'OwnableUnauthorizedAccount')
  })

  it('has no admin cancel power (removed by Q2)', async () => {
    const { amanat, admin, id } = await loadFixture(fundedFixture)
    await expect(amanat.connect(admin).cancelCampaign(id)).to.be.revertedWithCustomError(amanat, 'NotCampaignOrganisation')
  })

  it('hands the admin role over only when the new wallet accepts (Q7)', async () => {
    const { amanat, admin, outsider } = await loadFixture(deployFixture)
    await amanat.connect(admin).transferOwnership(outsider.address)
    expect(await amanat.owner()).to.equal(admin.address)
    expect(await amanat.pendingOwner()).to.equal(outsider.address)
    await amanat.connect(outsider).acceptOwnership()
    expect(await amanat.owner()).to.equal(outsider.address)
    await expect(amanat.connect(admin).pause()).to.be.revertedWithCustomError(amanat, 'OwnableUnauthorizedAccount')
  })

  it('cannot renounce the admin role (Q7)', async () => {
    const { amanat, admin } = await loadFixture(deployFixture)
    await expect(amanat.connect(admin).renounceOwnership()).to.be.revertedWithCustomError(amanat, 'RenounceDisabled')
  })

  it('pausing blocks new donations only (G1)', async () => {
    const f = await loadFixture(fundedFixture)
    const id2 = await createCampaign(f)
    await f.amanat.pause()
    await expect(f.amanat.connect(f.donorC).donate(id2, { value: avax(1) })).to.be.revertedWithCustomError(f.amanat, 'EnforcedPause')
    // Organisation work and voting carry on while paused.
    await f.amanat.connect(f.org).submitProof(f.id, ethers.id('receipt'))
    await expect(f.amanat.connect(f.donorA).voteToFreeze(f.id)).to.emit(f.amanat, 'VoteCast')
    await f.amanat.unpause()
    await expect(f.amanat.connect(f.donorC).donate(id2, { value: avax(1) })).to.emit(f.amanat, 'Donated')
  })
})

describe('Organisations (G5)', () => {
  it('registers as pending, then the admin approves', async () => {
    const { amanat, admin, org2 } = await loadFixture(deployFixture)
    await expect(amanat.connect(org2).registerOrg('Quetta Women Welfare', '')).to.emit(amanat, 'OrgRegistered').withArgs(org2.address, 'Quetta Women Welfare', '')
    expect((await amanat.getOrganisation(org2.address)).status).to.equal(Org.Pending)
    await expect(amanat.connect(admin).approveOrg(org2.address)).to.emit(amanat, 'OrgApproved').withArgs(org2.address)
    expect((await amanat.getOrganisation(org2.address)).status).to.equal(Org.Approved)
  })

  it('rejects double registration and bad names', async () => {
    const { amanat, org, org2 } = await loadFixture(deployFixture)
    await expect(amanat.connect(org).registerOrg('Again', '')).to.be.revertedWithCustomError(amanat, 'AlreadyRegistered')
    await expect(amanat.connect(org2).registerOrg('', '')).to.be.revertedWithCustomError(amanat, 'InvalidName')
    await expect(amanat.connect(org2).registerOrg('x'.repeat(101), '')).to.be.revertedWithCustomError(amanat, 'InvalidName')
    await expect(amanat.connect(org2).registerOrg('Ok', 'u'.repeat(201))).to.be.revertedWithCustomError(amanat, 'InvalidMetadataURI')
  })

  it('an unapproved organisation cannot create campaigns', async () => {
    const f = await loadFixture(deployFixture)
    await f.amanat.connect(f.org2).registerOrg('Not yet approved', '')
    await expect(createCampaign(f, {}, f.org2)).to.be.revertedWithCustomError(f.amanat, 'OrganisationNotApproved')
    await expect(createCampaign(f, {}, f.outsider)).to.be.revertedWithCustomError(f.amanat, 'OrganisationNotApproved')
  })

  it('suspends and reinstates, with valid transitions only', async () => {
    const { amanat, admin, org, org2 } = await loadFixture(deployFixture)
    await expect(amanat.connect(admin).suspendOrg(org.address)).to.emit(amanat, 'OrgSuspended')
    await expect(amanat.connect(admin).suspendOrg(org.address)).to.be.revertedWithCustomError(amanat, 'InvalidOrgStatus')
    await amanat.connect(admin).approveOrg(org.address)
    await expect(amanat.connect(admin).approveOrg(org.address)).to.be.revertedWithCustomError(amanat, 'InvalidOrgStatus')
    await expect(amanat.connect(admin).approveOrg(org2.address)).to.be.revertedWithCustomError(amanat, 'InvalidOrgStatus')
  })
})
