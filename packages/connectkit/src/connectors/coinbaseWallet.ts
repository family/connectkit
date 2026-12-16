import {
  coinbaseWallet as wagmiCoinbaseWallet,
  type CoinbaseWalletParameters as WagmiCoinbaseWalletParameters,
} from 'wagmi/connectors/coinbaseWallet';
import { lazyConnector } from './lazyConnector';

export type CoinbaseWalletParameters = {
  appName: string;
  appIcon?: string;
} & Omit<WagmiCoinbaseWalletParameters, 'appName' | 'appLogoUrl'>;

/**
 * Coinbase Wallet. Needs `@coinbase/wallet-sdk`, which loads when ConnectKit's
 * modal opens (Safari only opens its popup straight from the click), when the
 * wallet connects, or when a stored connection needs it.
 */
export const coinbaseWallet = ({
  appName,
  appIcon,
  ...parameters
}: CoinbaseWalletParameters) =>
  lazyConnector({
    id: 'coinbaseWalletSDK',
    name: 'Coinbase Wallet',
    type: wagmiCoinbaseWallet.type,
    rdns: 'com.coinbase.wallet',
    loadOnModalOpen: true,
    sdk: '@coinbase/wallet-sdk',
    load: async () =>
      wagmiCoinbaseWallet({ ...parameters, appName, appLogoUrl: appIcon }),
  });
