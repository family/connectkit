import { createElement, createContext, useContext, useState } from 'react';
import { TestBenchProvider } from '../TestbenchProvider';

import { getDefaultConfig, wallets } from 'connectkit';
import { aaveAccount } from 'connectkit/connectors/aaveAccount';
import { coinbaseWallet } from 'connectkit/connectors/coinbaseWallet';
import { metaMask } from 'connectkit/connectors/metaMask';
import { safe } from 'connectkit/connectors/safe';
import { walletConnect } from 'connectkit/connectors/walletConnect';
import type { CreateConnectorFn } from 'wagmi';

import { WagmiProvider, createConfig } from 'wagmi';
import { defineChain, type Chain, http } from 'viem';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { mainnet } from 'viem/chains';

const avalanche: Chain = defineChain({
  id: 43_114,
  name: 'Avalanche',
  nativeCurrency: {
    decimals: 18,
    name: 'Avalanche',
    symbol: 'AVAX',
  },
  rpcUrls: {
    default: { http: ['https://api.avax.network/ext/bc/C/rpc'] },
  },
  blockExplorers: {
    default: { name: 'SnowTrace', url: 'https://snowtrace.io' },
    snowtrace: { name: 'SnowTrace', url: 'https://snowtrace.io' },
  },
  testnet: false,
});

// ?connectors=metaMask,coinbaseWallet replaces the default wallets, to test an app that slims them down
const getConnectorsFromUrl = () => {
  if (typeof window === 'undefined') {
    return undefined;
  }
  const names = new URLSearchParams(window.location.search).get('connectors');
  if (names === null) {
    return undefined;
  }
  const wanted = new Set(names.split(','));
  const connectors: CreateConnectorFn[] = [];
  if (wanted.has('aaveAccount')) {
    connectors.push(aaveAccount());
  }
  if (wanted.has('safe')) {
    connectors.push(safe());
  }
  if (wanted.has('metaMask')) {
    connectors.push(metaMask());
  }
  if (wanted.has('coinbaseWallet')) {
    connectors.push(coinbaseWallet());
  }
  if (wanted.has('walletConnect')) {
    connectors.push(walletConnect());
  }
  return connectors;
};

export const ckConfig = getDefaultConfig({
  /*
  chains: [
    mainnet,
    //avalanche
  ],
  transports: {
    [mainnet.id]: http(mainnet.rpcUrls.default.http[0]),
    //[avalanche.id]: http(avalanche.rpcUrls.default.http[0]),
  },
  */
  appName: 'ConnectKit testbench',
  appIcon: '/app.png',
  walletConnectProjectId: process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID!,
  //enableAaveAccount: false,
  connectors: getConnectorsFromUrl(),
});
const customConfig = {
  ...ckConfig,
  connectors: [wallets['rainbow'], ...(ckConfig.connectors ?? [])],
};
const config = createConfig(ckConfig);

const queryClient = new QueryClient();

type ContextValue = {};

const Context = createContext<ContextValue | null>(null);

export const Web3Provider = ({ children }: { children: React.ReactNode }) => {
  return createElement(
    Context.Provider,
    { value: {} },
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>
        <TestBenchProvider
        //customTheme={{ '--ck-font-family': 'monospace' }}
        >
          {children}
        </TestBenchProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
};

export const useWeb3 = () => {
  const context = useContext(Context);
  if (!context) throw Error('useWeb3 must be inside a Web3Provider.');
  return context;
};
