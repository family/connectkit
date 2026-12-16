import {
  walletConnect as wagmiWalletConnect,
  type WalletConnectParameters as WagmiWalletConnectParameters,
} from 'wagmi/connectors/walletConnect';
import { lazyConnector } from './lazyConnector';

export type WalletConnectParameters = Omit<
  WagmiWalletConnectParameters,
  'showQrModal'
>;

/**
 * WalletConnect. Needs `@walletconnect/ethereum-provider`, which loads when the
 * wallet connects (ConnectKit starts pairing as soon as its modal opens, for
 * the QR codes) or when a stored connection needs it.
 *
 * Get a project id at https://cloud.reown.com.
 */
export const walletConnect = (parameters: WalletConnectParameters) =>
  lazyConnector({
    id: 'walletConnect',
    name: 'WalletConnect',
    type: wagmiWalletConnect.type,
    sdk: '@walletconnect/ethereum-provider',
    load: async () => wagmiWalletConnect({ ...parameters, showQrModal: false }),
    createQrModalConnector: () =>
      wagmiWalletConnect({ ...parameters, showQrModal: true }),
  });
