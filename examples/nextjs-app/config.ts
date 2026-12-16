import { getDefaultConfig } from 'connectkit/config';
import { aaveAccount } from 'connectkit/connectors/aaveAccount';
import { metaMask } from 'connectkit/connectors/metaMask';
import { coinbaseWallet } from 'connectkit/connectors/coinbaseWallet';
import { walletConnect } from 'connectkit/connectors/walletConnect';
import { createConfig } from 'wagmi';
import { mainnet, polygon, optimism, arbitrum } from 'wagmi/chains';

const walletConnectProjectId = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID;

export const config = createConfig(
  getDefaultConfig({
    appName: 'ConnectKit Next.js demo',
    walletConnectProjectId,
    chains: [mainnet, polygon, optimism, arbitrum],
    connectors: [
      aaveAccount(),
      metaMask(),
      coinbaseWallet(),
      ...(walletConnectProjectId ? [walletConnect()] : []),
    ],
  })
);

declare module 'wagmi' {
  interface Register {
    config: typeof config;
  }
}
