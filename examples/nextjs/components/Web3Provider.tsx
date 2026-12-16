import React from 'react';

import { WagmiProvider, createConfig } from 'wagmi';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ConnectKitProvider } from 'connectkit';
import { getDefaultConfig } from 'connectkit/config';
import { aaveAccount } from 'connectkit/connectors/aaveAccount';
import { metaMask } from 'connectkit/connectors/metaMask';
import { coinbaseWallet } from 'connectkit/connectors/coinbaseWallet';
import { walletConnect } from 'connectkit/connectors/walletConnect';

const config = createConfig(
  getDefaultConfig({
    appName: 'ConnectKit Next.js demo',
    connectors: [
      aaveAccount(),
      metaMask(),
      coinbaseWallet({ appName: 'ConnectKit Next.js demo' }),
      walletConnect({
        projectId: process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID!,
      }),
    ],
  })
);

const queryClient = new QueryClient();

export const Web3Provider = ({ children }: { children: React.ReactNode }) => {
  return (
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>
        <ConnectKitProvider debugMode>{children}</ConnectKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
};
