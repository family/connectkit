import { CreateConnectorFn } from 'wagmi';
import type { EthereumProviderOptions as AaveAccountOptions } from '@aave/account';

import { aaveAccount } from './connectors/aaveAccount';
import { metaMask } from './connectors/metaMask';
import { checkConnectors } from './connectorChecks';

type DefaultConnectorsProps = {
  /** @deprecated Unused since 2.0: pass app details to `getDefaultConfig`. */
  app?: {
    name: string;
    icon?: string;
    description?: string;
    url?: string;
  };
  /** @deprecated The default connectors have no WalletConnect: list `walletConnect()` from `connectkit/connectors/walletConnect` and pass this to `getDefaultConfig`. */
  walletConnectProjectId?: string;
  /** @deprecated The default connectors have no Coinbase Wallet: list `coinbaseWallet()` from `connectkit/connectors/coinbaseWallet` and pass this to `getDefaultConfig`. */
  coinbaseWalletPreference?: unknown;
  enableAaveAccount?: boolean;
  aaveAccountOptions?: AaveAccountOptions;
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
  walletConnectProjectId,
  coinbaseWalletPreference,
}: DefaultConnectorsProps = {}): CreateConnectorFn[] => {
  const connectors: CreateConnectorFn[] = [];
  if (enableAaveAccount) {
    connectors.push(aaveAccount(aaveAccountOptions));
  }
  connectors.push(metaMask());

  if (walletConnectProjectId || coinbaseWalletPreference) {
    checkConnectors({
      connectors,
      chains: [],
      walletConnectProjectId,
      coinbaseWalletPreference,
    });
  }
  return connectors;
};

export default defaultConnectors;
