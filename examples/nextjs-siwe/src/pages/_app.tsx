import '@/styles/globals.css';
import { siweClient } from '@/utils/siweClient';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ConnectKitProvider } from 'connectkit';
import { getDefaultConfig } from 'connectkit/config';
import { aaveAccount } from 'connectkit/connectors/aaveAccount';
import { metaMask } from 'connectkit/connectors/metaMask';
import { walletConnect } from 'connectkit/connectors/walletConnect';
import type { AppProps } from 'next/app';
import { useState } from 'react';
import { WagmiProvider, createConfig } from 'wagmi';

const walletConnectProjectId = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID;

const config = createConfig(
  getDefaultConfig({
    appName: 'My ConnectKit App',
    walletConnectProjectId,
    connectors: [
      aaveAccount(),
      metaMask(),
      ...(walletConnectProjectId ? [walletConnect()] : []),
    ],
  })
);

export default function App({ Component, pageProps }: AppProps) {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>
        <siweClient.Provider>
          <ConnectKitProvider>
            <Component {...pageProps} />
          </ConnectKitProvider>
        </siweClient.Provider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
