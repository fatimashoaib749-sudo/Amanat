import { createContext, useContext } from 'react'

export const WalletContext = createContext(null)

export function useWallet() {
  return useContext(WalletContext) ?? {
    address: '',
    chainId: null,
    status: 'idle',
    error: '',
    connect: async () => null,
    disconnect: () => undefined,
  }
}
