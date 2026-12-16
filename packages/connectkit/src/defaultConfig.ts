import {
  http,
  type CreateConfigParameters,
  type CreateConnectorFn,
} from 'wagmi';
import { mainnet, polygon, optimism, arbitrum } from 'wagmi/chains';
import type { EthereumProviderOptions as AaveAccountOptions } from '@aave/account';

import defaultConnectors from './defaultConnectors';
import { checkConnectors } from './connectorChecks';
import {
  type LazyConnectorContext,
  isHiddenLazyConnector,
  loadsAtSetup,
  setLazyConnectorContext,
} from './connectors/lazyConnector';

// TODO: Move these to a provider rather than global variable
let globalAppName: string;
let globalAppIcon: string;
export const getAppName = () => globalAppName;
export const getAppIcon = () => globalAppIcon;

type DefaultConfigProps = {
  /** Shown in the ConnectKit modal, and the default `appName` of `coinbaseWallet()`. */
  appName: string;
  /** The default `appIcon` of `coinbaseWallet()`. */
  appIcon?: string;
  /** With `appName`, `appIcon` and `appUrl`, the default `metadata` of `walletConnect()`. */
  appDescription?: string;
  /** With `appName`, `appIcon` and `appDescription`, the default `metadata` of `walletConnect()`. */
  appUrl?: string;

  /** The default `projectId` of `walletConnect()` from `connectkit/connectors/walletConnect`, which `connectors` must list. Get one at https://cloud.reown.com */
  walletConnectProjectId?: string;
  /** The default `preference` of `coinbaseWallet()` from `connectkit/connectors/coinbaseWallet`, which `connectors` must list. */
  coinbaseWalletPreference?: LazyConnectorContext['coinbaseWalletPreference'];
  // Aave Account options, used by the default connectors only
  enableAaveAccount?: boolean;
  aaveAccountOptions?: AaveAccountOptions;
} & Partial<CreateConfigParameters>;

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
}: DefaultConfigProps): CreateConfigParameters => {
  globalAppName = appName;
  if (appIcon) globalAppIcon = appIcon;

  // TODO: nice to have, automate transports based on chains, but for now just provide public if not provided
  const transports: CreateConfigParameters['transports'] =
    props?.transports ??
    Object.fromEntries(chains.map((chain) => [chain.id, http()]));

  // Without connectors: Aave Account and MetaMask, which need no extra SDK
  const connectors = arrangeConnectors(
    props?.connectors ??
      defaultConnectors({ enableAaveAccount, aaveAccountOptions })
  );

  const context: LazyConnectorContext = {
    appName,
    appIcon,
    appDescription,
    appUrl,
    walletConnectProjectId,
    coinbaseWalletPreference,
  };
  for (const connector of connectors) {
    setLazyConnectorContext(connector, context);
  }

  checkConnectors({
    connectors,
    chains,
    walletConnectProjectId,
    coinbaseWalletPreference,
  });

  const config: CreateConfigParameters<any, any> = {
    ...props,
    chains,
    connectors,
    transports,
  };

  return config;
};

export default defaultConfig;
