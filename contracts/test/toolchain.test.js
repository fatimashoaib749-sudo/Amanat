import { expect } from 'chai'
import { network } from 'hardhat'
import { NETWORKS } from '@amanat/shared'

// Phase 0 check that the toolchain works end to end.
// The real contract tests arrive with Amanat.sol in Phase 1.
describe('toolchain', () => {
  it('starts a simulated chain with funded test accounts', async () => {
    const { ethers } = await network.create()
    const [deployer, donor] = await ethers.getSigners()

    expect(await ethers.provider.getBalance(deployer.address)).to.be.greaterThan(0n)

    const tx = await donor.sendTransaction({ to: deployer.address, value: ethers.parseEther('1') })
    const receipt = await tx.wait()
    expect(receipt.status).to.equal(1)
  })

  it('knows the Fuji network settings', () => {
    expect(NETWORKS.fuji.chainId).to.equal(43113)
  })
})
