import {
  coinbaseWallet as wagmiCoinbaseWallet,
  type CoinbaseWalletParameters as WagmiCoinbaseWalletParameters,
} from 'wagmi/connectors/coinbaseWallet';
import { lazyConnector } from './lazyConnector';

export type CoinbaseWalletParameters = {
  /** Defaults to `getDefaultConfig`'s `appName`. */
  appName?: string;
  /** Defaults to `getDefaultConfig`'s `appIcon`. */
  appIcon?: string;
} & Omit<WagmiCoinbaseWalletParameters, 'appName' | 'appLogoUrl'>;

const sdk = ['@coinbase/wallet-sdk'];

const icon = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" fill="none"><rect rx="27%" width="20" height="20" fill="#0052FF"/><path fill-rule="evenodd" clip-rule="evenodd" d="M10.0001 17C13.8661 17 17.0001 13.866 17.0001 10C17.0001 6.13401 13.8661 3 10.0001 3C6.13413 3 3.00012 6.13401 3.00012 10C3.00012 13.866 6.13413 17 10.0001 17ZM8.25012 7.71429C7.95427 7.71429 7.71441 7.95414 7.71441 8.25V11.75C7.71441 12.0459 7.95427 12.2857 8.25012 12.2857H11.7501C12.046 12.2857 12.2858 12.0459 12.2858 11.75V8.25C12.2858 7.95414 12.046 7.71429 11.7501 7.71429H8.25012Z" fill="#fff"/></svg>'
)}`;

/**
 * Coinbase Wallet. Needs `@coinbase/wallet-sdk`, which loads when ConnectKit's
 * modal opens (Safari only opens its popup straight from the click), when the
 * wallet connects, or when a connection needs restoring.
 *
 * With `getDefaultConfig`, `appName`, `appIcon` and `preference` default to its
 * `appName`, `appIcon` and `coinbaseWalletPreference`.
 */
export const coinbaseWallet = (parameters: CoinbaseWalletParameters = {}) => {
  const { appName, appIcon, ...rest } = parameters;
  return lazyConnector({
    id: 'coinbaseWalletSDK',
    name: 'Coinbase Wallet',
    type: wagmiCoinbaseWallet.type,
    icon,
    rdns: 'com.coinbase.wallet',
    loadOnModalOpen: true,
    sdk,
    // Bundlers drop the check and its import from production builds
    importSdk:
      process.env.NODE_ENV === 'production'
        ? undefined
        : async () => {
            // The try block marks the optional peer for webpack, as wagmi's connectors do
            try {
              return await import(
                /* turbopackOptional: true */
                '@coinbase/wallet-sdk'
              );
            } catch (error) {
              throw error;
            }
          },
    validate: (context) => {
      if (!(appName ?? context.appName)) {
        throw new Error(
          '[ConnectKit] coinbaseWallet() needs an appName: pass coinbaseWallet({ appName }), or appName to getDefaultConfig.'
        );
      }
    },
    load: async (context) =>
      wagmiCoinbaseWallet({
        ...rest,
        appName: appName ?? context.appName,
        appLogoUrl: appIcon ?? context.appIcon,
        preference: rest.preference ?? context.coinbaseWalletPreference,
      }),
  });
};
