import { CreateConnectorFn } from 'wagmi';
import type { EthereumProviderOptions as AaveAccountOptions } from '@aave/account';

import { aaveAccount } from './connectors/aaveAccount';
import { coinbaseWallet } from './connectors/coinbaseWallet';
import {
  type LazyConnectorContext,
  setLazyConnectorContext,
} from './connectors/lazyConnector';
import { metaMask } from './connectors/metaMask';
import { safe } from './connectors/safe';
import { isInIframe } from './connectors/safeFrame';
import { walletConnect } from './connectors/walletConnect';

type DefaultConnectorsProps = {
  app: {
    name: string;
    icon?: string;
    description?: string;
    url?: string;
  };
  walletConnectProjectId?: string;
  coinbaseWalletPreference?: LazyConnectorContext['coinbaseWalletPreference'];
  enableAaveAccount?: boolean;
  aaveAccountOptions?: AaveAccountOptions;
};

/**
 * The wallets ConnectKit uses when `getDefaultConfig` gets no `connectors`:
 * Aave Account (when `enableAaveAccount` is set), Safe (inside an iframe),
 * MetaMask, Coinbase Wallet, and WalletConnect (when `walletConnectProjectId`
 * is set). Each wallet's SDK loads only once something needs it.
 */
const defaultConnectors = ({
  app,
  walletConnectProjectId,
  coinbaseWalletPreference,
  enableAaveAccount,
  aaveAccountOptions,
}: DefaultConnectorsProps): CreateConnectorFn[] => {
  const connectors: CreateConnectorFn[] = [];
  if (enableAaveAccount) {
    connectors.push(aaveAccount(aaveAccountOptions));
  }
  if (isInIframe()) {
    connectors.push(safe());
  }
  connectors.push(metaMask(), coinbaseWallet());
  if (walletConnectProjectId) {
    connectors.push(walletConnect());
  }

  const context: LazyConnectorContext = {
    appName: app.name,
    appIcon: app.icon,
    appDescription: app.description,
    appUrl: app.url,
    walletConnectProjectId,
    coinbaseWalletPreference,
  };
  for (const connector of connectors) {
    setLazyConnectorContext(connector, context);
  }
  return connectors;
};

export default defaultConnectors;
