import { useState } from 'react'
import { Wallet } from 'lucide-react'
import Button from '../ui/Button.jsx'
import HashChip from '../ui/HashChip.jsx'
import { useWallet } from '../../wallet/context.js'
import { isFujiChainId } from '../../wallet/metamask.js'

export default function MetaMaskConnect({ onConnected, variant = 'secondary', size = 'sm', className = '' }) {
  const { address, chainId, status, error, connect, disconnect } = useWallet()
  const [busy, setBusy] = useState(false)

  async function start() {
    setBusy(true)
    try {
      const result = await connect()
      onConnected?.(result)
    } catch {
      void 0
    } finally {
      setBusy(false)
    }
  }

  if (address && !isFujiChainId(chainId)) {
    return (
      <div className={`flex flex-col gap-2 ${className}`}>
        <HashChip kind="address" value={address} />
        <p className="text-sm text-alert">Switch MetaMask to Avalanche Fuji testnet.</p>
        <Button variant={variant} size={size} onClick={start} disabled={busy}>
          <Wallet className="size-4" aria-hidden="true" /> {busy ? 'Switching…' : 'Switch to Fuji'}
        </Button>
      </div>
    )
  }

  if (address) {
    return (
      <div className={`flex flex-wrap items-center gap-2 ${className}`}>
        <span className="text-xs text-ink-3">MetaMask · Fuji</span>
        <HashChip kind="address" value={address} />
        <Button size="sm" variant="quiet" onClick={disconnect}>Disconnect</Button>
      </div>
    )
  }

  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <Button variant={variant} size={size} onClick={start} disabled={busy}>
        <Wallet className="size-4" aria-hidden="true" /> {busy || status === 'connecting' ? 'Approve in MetaMask…' : 'Connect MetaMask'}
      </Button>
      {error && <p role="alert" className="text-sm text-alert">{error}</p>}
    </div>
  )
}
