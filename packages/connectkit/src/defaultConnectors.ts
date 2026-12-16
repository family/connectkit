import { CreateConnectorFn } from 'wagmi';
import type { EthereumProviderOptions as AaveAccountOptions } from '@aave/account';

import { aaveAccount } from './connectors/aaveAccount';
import { metaMask } from './connectors/metaMask';
import { getLazyConnectorId } from './connectors/lazyConnector';

type DefaultConnectorsProps = {
  /** @deprecated Unused since 2.0: pass app details to the wallets that need them. */
  app?: {
    name: string;
    icon?: string;
    description?: string;
    url?: string;
  };
  /** @deprecated Ignored since 2.0: use `walletConnect({ projectId })` from `connectkit/connectors/walletConnect`. */
  walletConnectProjectId?: string;
  /** @deprecated Ignored since 2.0: use `coinbaseWallet({ preference })` from `connectkit/connectors/coinbaseWallet`. */
  coinbaseWalletPreference?: unknown;
  enableAaveAccount?: boolean;
  aaveAccountOptions?: AaveAccountOptions;
};

// Warns only when the wallet the option was for isn't listed through ConnectKit's own entry point
export const warnIgnoredWalletOptions = (props: {
  walletConnectProjectId?: string;
  coinbaseWalletPreference?: unknown;
  connectors?: readonly CreateConnectorFn[];
}) => {
  const listed = (id: string) =>
    !!props.connectors?.some((c) => getLazyConnectorId(c) === id);
  if (props.walletConnectProjectId && !listed('walletConnect')) {
    console.warn(
      '[ConnectKit] walletConnectProjectId is ignored since ConnectKit 2.0. Add walletConnect({ projectId }) from connectkit/connectors/walletConnect to your connectors.'
    );
  }
  if (props.coinbaseWalletPreference && !listed('coinbaseWalletSDK')) {
    console.warn(
      '[ConnectKit] coinbaseWalletPreference is ignored since ConnectKit 2.0. Add coinbaseWallet({ appName, preference }) from connectkit/connectors/coinbaseWallet to your connectors.'
    );
  }
};

/**
 * The connectors ConnectKit uses when none are given: Aave Account (unless
 * `enableAaveAccount` is false) and MetaMask through its injected provider.
 * Neither needs an extra SDK. Since 2.0, Coinbase Wallet, WalletConnect and
 * Safe are added by importing them from `connectkit/connectors/<name>`.
 */
const defaultConnectors = ({
  enableAaveAccount = true,
  aaveAccountOptions,
  ...ignored
}: DefaultConnectorsProps = {}): CreateConnectorFn[] => {
  warnIgnoredWalletOptions(ignored);

  const connectors: CreateConnectorFn[] = [];
  if (enableAaveAccount) {
    connectors.push(aaveAccount(aaveAccountOptions));
  }
  connectors.push(metaMask());
  return connectors;
};

export default defaultConnectors;
