import {
  walletConnect as wagmiWalletConnect,
  type WalletConnectParameters as WagmiWalletConnectParameters,
} from 'wagmi/connectors/walletConnect';
import type { CreateConnectorFn } from 'wagmi';
import { type LazyConnectorContext, lazyConnector } from './lazyConnector';

export type WalletConnectLazyOptions = {
  createQrModalConnector: (context: LazyConnectorContext) => CreateConnectorFn;
};

export type WalletConnectParameters = Partial<
  Omit<WagmiWalletConnectParameters, 'showQrModal'>
>;

const getMetadata = (context: LazyConnectorContext) => {
  const { appName, appIcon, appDescription, appUrl } = context;
  if (!appName || !appIcon || !appDescription || !appUrl) {
    return undefined;
  }
  return {
    name: appName,
    description: appDescription,
    url: appUrl,
    icons: [appIcon],
  };
};

/**
 * WalletConnect. `@walletconnect/ethereum-provider` ships with ConnectKit and
 * loads when the wallet connects (ConnectKit starts pairing as soon as its
 * modal opens, for the QR codes) or when a connection needs restoring.
 *
 * With `getDefaultConfig`, `projectId` defaults to its `walletConnectProjectId`,
 * and `metadata` to its `appName`, `appIcon`, `appDescription` and `appUrl`
 * when all four are set. Get a project id at https://cloud.reown.com.
 *
 * Without a project id it leaves itself out: `getDefaultConfig` drops it, and
 * in a plain wagmi config it stays out of the wallet list and can't connect.
 */
export const walletConnect = (parameters: WalletConnectParameters = {}) => {
  const getParameters = (context: LazyConnectorContext) => ({
    ...parameters,
    projectId: parameters.projectId ?? context.walletConnectProjectId ?? '',
    metadata: parameters.metadata ?? getMetadata(context),
  });
  return lazyConnector({
    id: 'walletConnect',
    name: 'WalletConnect',
    type: wagmiWalletConnect.type,
    hidden: (context) => !getParameters(context).projectId,
    hiddenReason:
      'no project id was given. Pass walletConnectProjectId to getDefaultConfig, or walletConnect({ projectId }). Get one at https://cloud.reown.com',
    load: async (context) =>
      wagmiWalletConnect({ ...getParameters(context), showQrModal: false }),
    createQrModalConnector: (context) =>
      wagmiWalletConnect({ ...getParameters(context), showQrModal: true }),
  });
};
