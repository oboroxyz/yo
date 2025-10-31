import { OnchainKitProvider } from '@coinbase/onchainkit'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'
import { base } from 'viem/chains'
import { WagmiProvider } from 'wagmi'

import { getConfig } from '@/lib/wagmi'

// Environment variables are accessed at the top level to avoid HMR issues
const CDP_API_KEY = import.meta.env.WXT_CDP_CLIENT_API_KEY

export default function Providers({ children }: { children: React.ReactNode }) {
  // Create QueryClient inside component to ensure proper cleanup on HMR
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            refetchOnWindowFocus: false,
            retry: false
          }
        }
      })
  )

  const [config] = useState(() => getConfig())

  return (
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>
        <OnchainKitProvider apiKey={CDP_API_KEY} chain={base}>
          {children}
        </OnchainKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  )
}
