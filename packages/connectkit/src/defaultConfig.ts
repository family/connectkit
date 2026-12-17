import {
  http,
  type CreateConfigParameters,
  type CreateConnectorFn,
} from 'wagmi';
import { mainnet, polygon, optimism, arbitrum } from 'wagmi/chains';
import type { EthereumProviderOptions as AaveAccountOptions } from '@aave/account';

import defaultConnectors from './defaultConnectors';
import { warnWithoutWalletConnect } from './connectorChecks';
import {
  type LazyConnectorContext,
  getLazyConnectorId,
  isHiddenLazyConnector,
  loadsAtSetup,
  setLazyConnectorContext,
} from './connectors/lazyConnector';

// TODO: Move these to a provider rather than global variable
let globalAppName: string;
let globalAppIcon: string;
export const getAppName = () => globalAppName;
export const getAppIcon = () => globalAppIcon;

type AppDetails = {
  /** Shown in the ConnectKit modal, and the default `appName` of `coinbaseWallet()`. */
  appName: string;
  /** The default `appIcon` of `coinbaseWallet()`. */
  appIcon?: string;
  /** With `appName`, `appIcon` and `appUrl`, the default `metadata` of `walletConnect()`. */
  appDescription?: string;
  /** With `appName`, `appIcon` and `appDescription`, the default `metadata` of `walletConnect()`. */
  appUrl?: string;
  /** The default `preference` of `coinbaseWallet()`. */
  coinbaseWalletPreference?: LazyConnectorContext['coinbaseWalletPreference'];
} & Omit<Partial<CreateConfigParameters>, 'connectors'>;

export type DefaultConfigWithDefaultWallets = AppDetails & {
  /** WalletConnect's project id, for QR codes and mobile wallet links. Without one, the default wallets leave WalletConnect out. Get one at https://cloud.reown.com */
  walletConnectProjectId: string;
  /** Adds Aave Account to the default wallets. Defaults to true. */
  enableAaveAccount?: boolean;
  aaveAccountOptions?: AaveAccountOptions;
  connectors?: undefined;
};

export type DefaultConfigWithConnectors = AppDetails & {
  /** The default `projectId` of `walletConnect()`. Without one, `walletConnect()` leaves itself out. Get one at https://cloud.reown.com */
  walletConnectProjectId?: string;
  /** Only for the default wallets. List `aaveAccount()` in `connectors` yourself, or leave it out. */
  enableAaveAccount?: never;
  /** Only for the default wallets. List `aaveAccount(options)` in `connectors` instead. */
  aaveAccountOptions?: never;
  /** The wallets to offer. Leaving it undefined gives the default wallets. */
  connectors: CreateConnectorFn[] | undefined;
};

// A wallet that loads at setup (Safe in its iframe) goes first, so wagmi's reconnect tries it first
const arrangeConnectors = (connectors: readonly CreateConnectorFn[]) => {
  const shown = connectors.filter(
    (connector) => !isHiddenLazyConnector(connector)
  );
  return [
    ...shown.filter((connector) => loadsAtSetup(connector)),
    ...shown.filter((connector) => !loadsAtSetup(connector)),
  ];
};

const isLeftOutWalletConnect = (connector: CreateConnectorFn) =>
  getLazyConnectorId(connector) === 'walletConnect' &&
  isHiddenLazyConnector(connector);

const defaultConfig = ({
  appName = 'ConnectKit',
  appIcon,
  appDescription,
  appUrl,
  walletConnectProjectId,
  coinbaseWalletPreference,
  chains = [mainnet, polygon, optimism, arbitrum],
  client,
  enableAaveAccount = true,
  aaveAccountOptions,
  ...props
}:
  | DefaultConfigWithDefaultWallets
  | DefaultConfigWithConnectors): CreateConfigParameters => {
  globalAppName = appName;
  if (appIcon) globalAppIcon = appIcon;

  // TODO: nice to have, automate transports based on chains, but for now just provide public if not provided
  const transports: CreateConfigParameters['transports'] =
    props?.transports ??
    Object.fromEntries(chains.map((chain) => [chain.id, http()]));

  const listed =
    props?.connectors ??
    defaultConnectors({
      app: {
        name: appName,
        icon: appIcon,
        description: appDescription,
        url: appUrl,
      },
      walletConnectProjectId,
      coinbaseWalletPreference,
      enableAaveAccount,
      aaveAccountOptions,
    });

  const context: LazyConnectorContext = {
    appName,
    appIcon,
    appDescription,
    appUrl,
    walletConnectProjectId,
    coinbaseWalletPreference,
  };
  for (const connector of listed) {
    setLazyConnectorContext(connector, context);
  }

  if (
    process.env.NODE_ENV !== 'production' &&
    listed.some(isLeftOutWalletConnect)
  ) {
    warnWithoutWalletConnect(
      '[ConnectKit] walletConnect() was left out because it has no project id, so QR codes and mobile wallet links are off. Pass walletConnectProjectId to getDefaultConfig, or walletConnect({ projectId }).'
    );
  }

  const config: CreateConfigParameters<any, any> = {
    ...props,
    chains,
    connectors: arrangeConnectors(listed),
    transports,
  };

  return config;
};

export default defaultConfig;
