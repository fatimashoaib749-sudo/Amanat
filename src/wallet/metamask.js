import { NETWORKS } from '@amanat/shared'

const FUJI = NETWORKS.fuji
export const FUJI_CHAIN_ID_HEX = `0x${FUJI.chainId.toString(16)}`
export const METAMASK_EVENT = 'amanat:metamask'
const STORAGE_KEY = 'amanat-metamask-address'
const FUJI_CHAIN_PARAMS = {
  chainId: FUJI_CHAIN_ID_HEX,
  chainName: FUJI.name,
  nativeCurrency: { name: 'Avalanche', symbol: FUJI.currency, decimals: 18 },
  rpcUrls: [FUJI.rpcUrl],
  blockExplorerUrls: [FUJI.explorer],
}

function asError(cause) {
  const code = Number(cause?.code ?? cause?.cause?.code ?? 0)
  if (code === 4001) return new Error('You rejected the request in MetaMask.')
  if (cause instanceof Error) return cause
  return new Error(cause?.message || 'The MetaMask request failed.')
}

export function getMetaMaskProvider() {
  if (typeof window === 'undefined') return null
  const candidates = window.ethereum?.providers ?? [window.ethereum]
  return candidates.find((provider) => provider?.isMetaMask) ?? null
}

export function isMetaMaskAvailable() {
  return Boolean(getMetaMaskProvider())
}

export function isFujiChainId(chainId) {
  return String(chainId ?? '').toLowerCase() === FUJI_CHAIN_ID_HEX
}

export function getConnectedWalletAddress() {
  try {
    return localStorage.getItem(STORAGE_KEY) || ''
  } catch {
    return ''
  }
}

export function rememberMetaMask(address) {
  try {
    if (address) localStorage.setItem(STORAGE_KEY, address)
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    void 0
  }
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(METAMASK_EVENT, { detail: { address } }))
}

async function ensureFuji(provider) {
  const chainId = await provider.request({ method: 'eth_chainId' })
  if (isFujiChainId(chainId)) return chainId
  try {
    await provider.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: FUJI_CHAIN_ID_HEX }] })
  } catch (cause) {
    const code = Number(cause?.code ?? cause?.cause?.code ?? 0)
    if (code !== 4902 && code !== -32603) throw asError(cause)
    await provider.request({ method: 'wallet_addEthereumChain', params: [FUJI_CHAIN_PARAMS] })
  }
  return await provider.request({ method: 'eth_chainId' })
}

export async function connectMetaMask() {
  const provider = getMetaMaskProvider()
  if (!provider) throw new Error('MetaMask is not installed. Install it, then reload this page.')
  try {
    const accounts = await provider.request({ method: 'eth_requestAccounts' })
    const address = accounts?.[0]
    if (!address) throw new Error('No account was shared from MetaMask.')
    const chainId = await ensureFuji(provider)
    rememberMetaMask(address)
    return { address, chainId }
  } catch (cause) {
    throw asError(cause)
  }
}

export function clearMetaMask() {
  rememberMetaMask('')
}

export function watchMetaMask(listener) {
  const provider = getMetaMaskProvider()
  if (!provider || typeof provider.on !== 'function') return () => undefined
  const onAccounts = (accounts) => {
    const address = accounts?.[0] ?? ''
    rememberMetaMask(address)
    listener({ address })
  }
  const onChain = (chainId) => listener({ chainId })
  provider.on('accountsChanged', onAccounts)
  provider.on('chainChanged', onChain)
  return () => {
    provider.removeListener?.('accountsChanged', onAccounts)
    provider.removeListener?.('chainChanged', onChain)
  }
}
