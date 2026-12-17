// A ConnectKit 1.x app's setup, unchanged: it must keep compiling on 2.0
import React from 'react';
import { WagmiProvider, createConfig, http } from 'wagmi';
import { mainnet, polygon } from 'wagmi/chains';
import { injected } from 'wagmi/connectors';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  ConnectKitButton,
  ConnectKitProvider,
  getDefaultConfig,
  getDefaultConnectors,
} from '../../src';

export const config = createConfig(
  getDefaultConfig({
    appName: 'My App',
    appIcon: 'https://my.app/icon.png',
    appDescription: 'My app',
    appUrl: 'https://my.app',
    walletConnectProjectId: process.env.WALLETCONNECT_PROJECT_ID!,
    coinbaseWalletPreference: { options: 'smartWalletOnly' },
    chains: [mainnet, polygon],
    transports: {
      [mainnet.id]: http(),
      [polygon.id]: http(),
    },
    enableAaveAccount: false,
    ssr: true,
  })
);

export const configWithExtraConnector = createConfig(
  getDefaultConfig({
    appName: 'My App',
    walletConnectProjectId: process.env.WALLETCONNECT_PROJECT_ID!,
    coinbaseWalletPreference: 'smartWalletOnly',
    connectors: [
      ...getDefaultConnectors({
        app: { name: 'My App' },
        walletConnectProjectId: process.env.WALLETCONNECT_PROJECT_ID!,
        enableAaveAccount: true,
      }),
      injected(),
    ],
  })
);

const queryClient = new QueryClient();

export const App = () => (
  <WagmiProvider config={config}>
    <QueryClientProvider client={queryClient}>
      <ConnectKitProvider
        theme="auto"
        mode="dark"
        options={{ walletConnectCTA: 'both', hideBalance: true }}
      >
        <ConnectKitButton />
      </ConnectKitProvider>
    </QueryClientProvider>
  </WagmiProvider>
);
