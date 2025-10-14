import { OnchainKitProvider } from "@coinbase/onchainkit";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";
import { createConfig, http, WagmiProvider } from "wagmi";
import { baseSepolia } from "wagmi/chains";
import { coinbaseWallet } from "wagmi/connectors";

const queryClient = new QueryClient();

export default function Providers({ children }: { children: React.ReactNode }) {
  // Move config creation inside the component to ensure it's created in the correct context
  const wagmiConfig = React.useMemo(() => createConfig({
    chains: [baseSepolia],
    connectors: [
      coinbaseWallet({
        appName: "yo!",
        appLogoUrl: "https://yo.box/favicon.png",
        preference: {
          options: "smartWalletOnly",
        },
      }),
    ],
    transports: {
      [baseSepolia.id]: http(
        `https://api.developer.coinbase.com/rpc/v1/base-sepolia/${import.meta.env?.CDP_CLIENT_API_KEY || ''}`,
      ),
    },
    ssr: false,
  }), []);

  const onchainKitConfig = {
    apiKey: import.meta.env?.CDP_CLIENT_API_KEY,
    chain: baseSepolia,
    config: {
      appearance: {
        name: "yo!",
        logo: "https://yo.box/icon.png",
        mode: "auto" as const,
        theme: "default" as const,
      },
    },
  };

  const _fcConfig = {
    relay: "https://relay.farcaster.xyz",
    rpcUrl: `https://opt-mainnet.g.alchemy.com/v2/${import.meta.env?.ALCHEMY_API_KEY}`,
    domain: "yo.box",
    siweUri: "https://yo.box/auth",
  };

  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <OnchainKitProvider {...onchainKitConfig}>
          {children}
        </OnchainKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
