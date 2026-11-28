import hardhatToolboxMochaEthers from '@nomicfoundation/hardhat-toolbox-mocha-ethers'
import { configVariable, defineConfig } from 'hardhat/config'
import { NETWORKS } from '@amanat/shared'

/**
 * Secrets are never written in this file or committed.
 * FUJI_PRIVATE_KEY is read from Hardhat's encrypted keystore
 * (`npx hardhat keystore set FUJI_PRIVATE_KEY`) or an environment variable,
 * and only when a Fuji command actually runs.
 */
export default defineConfig({
  plugins: [hardhatToolboxMochaEthers],
  solidity: {
    profiles: {
      default: { version: '0.8.28' },
      production: {
        version: '0.8.28',
        settings: { optimizer: { enabled: true, runs: 200 } },
      },
    },
  },
  networks: {
    // In-process simulated chain used by `hardhat test`.
    hardhat: { type: 'edr-simulated', chainType: 'l1' },
    fuji: {
      type: 'http',
      chainType: 'l1',
      chainId: NETWORKS.fuji.chainId,
      url: process.env.FUJI_RPC_URL || NETWORKS.fuji.rpcUrl, // an empty value in .env also means "use the default"
      accounts: [configVariable('FUJI_PRIVATE_KEY')],
    },
  },
})
