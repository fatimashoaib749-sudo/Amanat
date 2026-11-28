import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  BaseError,
  ContractFunctionRevertedError,
  createPublicClient,
  createWalletClient,
  defineChain,
  http,
} from 'viem'

/**
 * Talks to the Amanat smart contract (contracts/contracts/Amanat.sol, the same code the
 * 65 contract tests cover) running on a LOCAL Hardhat test chain.
 *
 * Every transaction here is real EVM execution of the real contract, but on a private
 * chain on this computer: it is NOT Avalanche, nothing is public, and the "AVAX" is
 * test currency with no value. Every API response that includes chain data says so.
 */
export const LOCAL_CHAIN = defineChain({
  id: 31337,
  name: 'Local Hardhat test chain',
  nativeCurrency: { name: 'Test AVAX', symbol: 'AVAX', decimals: 18 },
  rpcUrls: { default: { http: ['http://127.0.0.1:8545'] } },
})

/** Attached to every chain record the API returns. */
export const CHAIN_LABEL = Object.freeze({
  network: 'local-simulated',
  chainId: 31337,
  simulated: true,
  note: 'Local Hardhat test chain on this computer. Not Avalanche, not public, no real funds.',
})

const ARTIFACT = fileURLToPath(new URL('../../../contracts/artifacts/contracts/Amanat.sol/Amanat.json', import.meta.url))

export function loadArtifact() {
  try {
    return JSON.parse(readFileSync(ARTIFACT, 'utf8'))
  } catch {
    throw new Error('Contract artifact not found. Run `npm run contracts:compile` first.')
  }
}

/**
 * Demo accounts: Hardhat's built-in, unlocked test accounts (the node signs for them, so
 * no private key appears anywhere in this code). Index = position in eth_accounts.
 */
export const PERSONAS = [
  { id: 'admin', index: 0, role: 'admin', label: 'Amanat admin' },
  { id: 'org', index: 1, role: 'organisation', label: 'Dadu Riverbank Trust' },
  { id: 'org2', index: 2, role: 'organisation', label: 'Quetta Women Welfare (not yet approved)' },
  { id: 'donor1', index: 3, role: 'donor', label: 'Ayesha (donor)' },
  { id: 'donor2', index: 4, role: 'donor', label: 'Bilal (donor)' },
  { id: 'donor3', index: 5, role: 'donor', label: 'Sana (donor)' },
  { id: 'shop', index: 6, role: 'destination', label: 'Ration shop, Dadu' },
  { id: 'transport', index: 7, role: 'destination', label: 'Transport company' },
  { id: 'hospital', index: 8, role: 'destination', label: 'District hospital' },
]

export async function connect(rpcUrl) {
  const chain = { ...LOCAL_CHAIN, rpcUrls: { default: { http: [rpcUrl] } } }
  const transport = http(rpcUrl, { retryCount: 0 })
  const pub = createPublicClient({ chain, transport })
  const chainId = await pub.getChainId()
  if (chainId !== LOCAL_CHAIN.id) {
    // Safety: the demo signs with unlocked node accounts, which only a local test node has.
    throw new Error(`Refusing to run: chain ${chainId} is not the local Hardhat test chain (31337).`)
  }
  const accounts = await pub.request({ method: 'eth_accounts' })
  const personas = PERSONAS.map((p) => ({ ...p, address: accounts[p.index].toLowerCase() }))
  const wallets = new Map(personas.map((p) => [p.id, createWalletClient({ chain, transport, account: accounts[p.index] })]))
  return { pub, chain, personas, wallets }
}

export async function deploy(ctx, { minObjectionWindow, freezeThresholdBps }) {
  const { abi, bytecode } = loadArtifact()
  const admin = ctx.wallets.get('admin')
  const hash = await admin.deployContract({ abi, bytecode, args: [admin.account.address, BigInt(minObjectionWindow), freezeThresholdBps] })
  const receipt = await ctx.pub.waitForTransactionReceipt({ hash })
  return receipt.contractAddress.toLowerCase()
}

/**
 * Sends a contract call as a demo persona. The call is simulated first, so a call the
 * contract would refuse fails with the contract's own error name and costs nothing.
 */
export async function send(ctx, personaId, functionName, args = [], value) {
  const wallet = ctx.wallets.get(personaId)
  const { abi } = ctx.artifact
  const { request } = await ctx.pub.simulateContract({
    address: ctx.address,
    abi,
    functionName,
    args,
    account: wallet.account,
    ...(value !== undefined ? { value } : {}),
  })
  const hash = await wallet.writeContract(request)
  const receipt = await ctx.pub.waitForTransactionReceipt({ hash })
  if (receipt.status !== 'success') throw new Error(`Transaction ${hash} reverted`)
  return { hash, blockNumber: Number(receipt.blockNumber) }
}

export function read(ctx, functionName, args = []) {
  return ctx.pub.readContract({ address: ctx.address, abi: ctx.artifact.abi, functionName, args })
}

/** The contract's custom error name (e.g. "ExceedsGoal") and arguments, if that is why a call failed. */
export function revertReason(err) {
  if (!(err instanceof BaseError)) return null
  const revert = err.walk((e) => e instanceof ContractFunctionRevertedError)
  if (!revert) return null
  return { name: revert.data?.errorName ?? revert.reason ?? 'Reverted', args: revert.data?.args ?? [] }
}

/** Moves the local chain's clock forward (only possible on a simulated chain). */
export async function advanceTime(ctx, seconds) {
  await ctx.pub.request({ method: 'evm_increaseTime', params: [seconds] })
  await ctx.pub.request({ method: 'evm_mine', params: [] })
}

export async function now(ctx) {
  return Number((await ctx.pub.getBlock()).timestamp)
}
