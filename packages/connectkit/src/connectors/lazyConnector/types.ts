import type { CreateConnectorFn } from 'wagmi';
import type { CoinbaseWalletParameters } from 'wagmi/connectors/coinbaseWallet';
import type { AaveAccountLazyOptions } from '../aaveAccount';
import type { CoinbaseWalletLazyOptions } from '../coinbaseWallet';
import type { SafeLazyOptions } from '../safe';
import type { WalletConnectLazyOptions } from '../walletConnect';

type CoinbaseWalletPreference = NonNullable<
  CoinbaseWalletParameters['preference']
>;

/** Coinbase Wallet's preference, or just its `options`, as ConnectKit 1.x accepted. */
export type CoinbaseWalletPreferenceOption =
  | CoinbaseWalletPreference
  | CoinbaseWalletPreference['options'];

export type ConnectorParameters = Parameters<CreateConnectorFn>[0];

export type RealConnector = ReturnType<CreateConnectorFn> & {
  emitter: ConnectorParameters['emitter'];
  uid: string;
};

/**
 * What a lazy connector adds to its wagmi connector, under `connectkit`.
 * ConnectKit's modal reads it; apps can call `load` to warm a wallet up.
 */
export type LazyConnectorProperties = {
  /** Imports and sets up the real connector. Safe to call more than once; does nothing while `hidden`. */
  load(): Promise<void>;
  /** ConnectKit loads it as soon as its modal opens. */
  loadOnModalOpen: boolean;
  /** Left out of ConnectKit's wallet list. */
  hidden: boolean;
  /** For WalletConnect: the same connector, with WalletConnect's own QR modal. */
  createQrModalConnector?: () => CreateConnectorFn;
};

/**
 * App details `getDefaultConfig` hands to ConnectKit's wallets. A wallet's own
 * options win over them.
 */
export type LazyConnectorContext = {
  appName?: string;
  appIcon?: string;
  appDescription?: string;
  appUrl?: string;
  walletConnectProjectId?: string;
  coinbaseWalletPreference?: CoinbaseWalletPreferenceOption;
};

type VisibleWallet = {
  hidden?: undefined;
  hiddenReason?: undefined;
};

type HideableWallet = {
  /** Left out of the wallet list, and of `getDefaultConfig`'s connectors. Decided with the app details when the wagmi config is created. */
  hidden: boolean | ((context: LazyConnectorContext) => boolean);
  /** Why `connect()` throws while `hidden`. */
  hiddenReason: string;
};

type SharedLazyConnectorParameters = {
  id: string;
  name: string;
  type: string;
  load: (context: LazyConnectorContext) => Promise<CreateConnectorFn>;
  loadOnModalOpen?: boolean;
} & (VisibleWallet | HideableWallet);

export type LazyConnectorParameters = SharedLazyConnectorParameters &
  Partial<AaveAccountLazyOptions> &
  Partial<CoinbaseWalletLazyOptions> &
  Partial<SafeLazyOptions> &
  Partial<WalletConnectLazyOptions>;
