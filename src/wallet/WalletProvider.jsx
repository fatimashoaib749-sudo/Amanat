import { useCallback, useEffect, useMemo, useState } from 'react'
import { WalletContext } from './context.js'
import { clearMetaMask, connectMetaMask, getConnectedWalletAddress, getMetaMaskProvider, METAMASK_EVENT, watchMetaMask } from './metamask.js'

export default function WalletProvider({ children }) {
  const [address, setAddress] = useState(() => getConnectedWalletAddress())
  const [chainId, setChainId] = useState(null)
  const [connecting, setConnecting] = useState(false)
  const [error, setError] = useState('')
  const status = connecting ? 'connecting' : address ? 'connected' : 'idle'

  useEffect(() => {
    const provider = getMetaMaskProvider()
    if (!provider) return undefined
    let active = true
    provider
      .request({ method: 'eth_accounts' })
      .then((accounts) => {
        if (!active || !accounts?.[0]) return
        setAddress(accounts[0])
        provider.request({ method: 'eth_chainId' }).then((id) => { if (active) setChainId(id) }).catch(() => undefined)
      })
      .catch(() => undefined)
    return () => { active = false }
  }, [])

  useEffect(() => {
    const stop = watchMetaMask(({ address: nextAddress, chainId: nextChainId }) => {
      if (nextAddress !== undefined) setAddress(nextAddress)
      if (nextChainId !== undefined) setChainId(nextChainId)
    })
    const sync = () => setAddress(getConnectedWalletAddress())
    window.addEventListener(METAMASK_EVENT, sync)
    return () => {
      stop()
      window.removeEventListener(METAMASK_EVENT, sync)
    }
  }, [])

  const connect = useCallback(async () => {
    setError('')
    setConnecting(true)
    try {
      const result = await connectMetaMask()
      setAddress(result.address)
      setChainId(result.chainId)
      return result
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'MetaMask could not be connected.'
      setError(message)
      throw cause
    } finally {
      setConnecting(false)
    }
  }, [])

  const disconnect = useCallback(() => {
    clearMetaMask()
    setAddress('')
    setChainId(null)
    setError('')
  }, [])

  const value = useMemo(
    () => ({ address, chainId, status, error, connect, disconnect }),
    [address, chainId, status, error, connect, disconnect],
  )

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>
}
