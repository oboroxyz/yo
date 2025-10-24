import { base, baseSepolia } from 'viem/chains';
import { createConfig, http } from 'wagmi';
import { coinbaseWallet } from 'wagmi/connectors';

export function getConfig() {
  return createConfig({
    chains: [base, baseSepolia],
    connectors: [
      coinbaseWallet({
        appName: 'yo!',
        preference: 'smartWalletOnly',
        version: '4',
      }),
    ],
    ssr: false,
    transports: {
      [base.id]: http(
        `https://api.developer.coinbase.com/rpc/v1/base/${import.meta.env?.WXT_CDP_CLIENT_API_KEY || ''}`,
      ),
      [baseSepolia.id]: http(
        `https://api.developer.coinbase.com/rpc/v1/base-sepolia/${import.meta.env?.WXT_CLIENT_API_KEY || ''}`,
      ),
    },
  });
}

declare module 'wagmi' {
  interface Register {
    config: ReturnType<typeof getConfig>;
  }
}
