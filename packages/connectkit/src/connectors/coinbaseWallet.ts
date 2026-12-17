import {
  coinbaseWallet as wagmiCoinbaseWallet,
  type CoinbaseWalletParameters as WagmiCoinbaseWalletParameters,
} from 'wagmi/connectors/coinbaseWallet';
import {
  type CoinbaseWalletPreferenceOption,
  type LazyConnectorContext,
  lazyConnector,
} from './lazyConnector';

export type CoinbaseWalletLazyOptions = {
  rdns: string | readonly string[];
  /** Throws when an option the wallet needs is missing. Runs when the wagmi config is created. */
  validate: (context: LazyConnectorContext) => void;
};

export type CoinbaseWalletParameters = {
  /** Defaults to `getDefaultConfig`'s `appName`. */
  appName?: string;
  /** Defaults to `getDefaultConfig`'s `appIcon`. */
  appIcon?: string;
  /** Defaults to `getDefaultConfig`'s `coinbaseWalletPreference`. */
  preference?: CoinbaseWalletPreferenceOption;
} & Omit<
  WagmiCoinbaseWalletParameters,
  'appName' | 'appLogoUrl' | 'preference'
>;

const toPreference = (preference?: CoinbaseWalletPreferenceOption) => {
  if (typeof preference === 'string') {
    return { options: preference };
  }
  return preference;
};

/**
 * Coinbase Wallet. `@coinbase/wallet-sdk` ships with ConnectKit and loads when
 * ConnectKit's modal opens (Safari only opens its popup straight from the
 * click), when the wallet connects, or when a connection needs restoring.
 *
 * With `getDefaultConfig`, `appName`, `appIcon` and `preference` default to its
 * `appName`, `appIcon` and `coinbaseWalletPreference`.
 */
export const coinbaseWallet = (parameters: CoinbaseWalletParameters = {}) => {
  const { appName, appIcon, preference, ...rest } = parameters;
  return lazyConnector({
    id: 'coinbaseWalletSDK',
    name: 'Coinbase Wallet',
    type: wagmiCoinbaseWallet.type,
    rdns: 'com.coinbase.wallet',
    loadOnModalOpen: true,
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
        preference: toPreference(
          preference ?? context.coinbaseWalletPreference
        ),
      }),
  });
};
