import { beforeEach, describe, expect, it, vi } from 'vitest'
import { connectMetaMask, getConnectedWalletAddress } from './metamask.js'

const provider = {
  isMetaMask: true,
  request: vi.fn(),
  on: vi.fn(),
  removeListener: vi.fn(),
}

beforeEach(() => {
  localStorage.clear()
  window.ethereum = provider
  provider.request.mockReset()
})

describe('MetaMask Fuji connection', () => {
  it('requests an account and switches to Fuji', async () => {
    provider.request.mockImplementation(({ method, params }) => {
      if (method === 'eth_requestAccounts') return Promise.resolve(['0xabc'])
      if (method === 'eth_chainId') return Promise.resolve('0x1')
      if (method === 'wallet_switchEthereumChain') {
        expect(params).toEqual([{ chainId: '0xa869' }])
        return Promise.resolve(null)
      }
      return Promise.resolve(null)
    })

    const result = await connectMetaMask()

    expect(result.address).toBe('0xabc')
    expect(getConnectedWalletAddress()).toBe('0xabc')
  })

  it('adds Fuji when MetaMask does not know the network', async () => {
    provider.request.mockImplementation(({ method }) => {
      if (method === 'eth_requestAccounts') return Promise.resolve(['0xdef'])
      if (method === 'eth_chainId') return Promise.resolve('0x1')
      if (method === 'wallet_switchEthereumChain') return Promise.reject(Object.assign(new Error('Unknown chain'), { code: 4902 }))
      return Promise.resolve(null)
    })

    await connectMetaMask()

    expect(provider.request).toHaveBeenCalledWith(expect.objectContaining({
      method: 'wallet_addEthereumChain',
      params: [expect.objectContaining({ chainId: '0xa869', chainName: 'Avalanche Fuji testnet' })],
    }))
  })
})
