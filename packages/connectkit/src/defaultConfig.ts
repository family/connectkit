import { http, type CreateConfigParameters } from 'wagmi';
import { mainnet, polygon, optimism, arbitrum } from 'wagmi/chains';
import type { EthereumProviderOptions as AaveAccountOptions } from '@aave/account';

import defaultConnectors, {
  warnIgnoredWalletOptions,
} from './defaultConnectors';

// TODO: Move these to a provider rather than global variable
let globalAppName: string;
let globalAppIcon: string;
export const getAppName = () => globalAppName;
export const getAppIcon = () => globalAppIcon;

type DefaultConfigProps = {
  appName: string;
  appIcon?: string;
  /** @deprecated Unused since 2.0: pass `metadata` to `walletConnect()`. */
  appDescription?: string;
  /** @deprecated Unused since 2.0: pass `metadata` to `walletConnect()`. */
  appUrl?: string;

  /** @deprecated Ignored since 2.0: use `walletConnect({ projectId })` from `connectkit/connectors/walletConnect`. */
  walletConnectProjectId?: string;
  /** @deprecated Ignored since 2.0: use `coinbaseWallet({ preference })` from `connectkit/connectors/coinbaseWallet`. */
  coinbaseWalletPreference?: unknown;
  // Aave Account options, used by the default connectors only
  enableAaveAccount?: boolean;
  aaveAccountOptions?: AaveAccountOptions;
} & Partial<CreateConfigParameters>;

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

  warnIgnoredWalletOptions({
    walletConnectProjectId,
    coinbaseWalletPreference,
    connectors: props?.connectors,
  });

  // Without connectors: Aave Account and MetaMask, which need no extra SDK
  const connectors: CreateConfigParameters['connectors'] =
    props?.connectors ??
    defaultConnectors({ enableAaveAccount, aaveAccountOptions });

  const config: CreateConfigParameters<any, any> = {
    ...props,
    chains,
    connectors,
    transports,
  };

  return config;
};

export default defaultConfig;
