import type { Connector } from 'wagmi';
import { useState } from 'react';
import { useContext } from '../components/ConnectKit';
import { getLazyConnectorProperties } from '../connectors/lazyConnector';

import { isWalletConnectConnector } from '../utils';
import { useConnect } from './useConnect';

/**
 * Opens WalletConnect's own QR modal. Only ConnectKit's `walletConnect()` from
 * `connectkit/connectors/walletConnect` can make that variant of itself, so with
 * any other WalletConnect connector `isAvailable` is false and the button hides.
 */
const isShownWalletConnect = (connector: Connector) =>
  (isWalletConnectConnector(connector.id) ||
    connector.type === 'walletConnect') &&
  !getLazyConnectorProperties(connector)?.hidden;

export function useWalletConnectModal() {
  const { log } = useContext();
  const { connectAsync, connectors } = useConnect();
  const [isOpen, setIsOpen] = useState(false);

  const walletConnectConnector = connectors.find(isShownWalletConnect);
  const createQrModalConnector = getLazyConnectorProperties(
    walletConnectConnector
  )?.createQrModalConnector;

  return {
    isAvailable: !!createQrModalConnector,
    isOpen,
    open: async () => {
      if (!createQrModalConnector) {
        log('No WalletConnect connector with a QR modal available');
        return;
      }

      // add modal styling because wagmi does not let you add styling to the modal
      const w3mcss = document.createElement('style');
      w3mcss.innerHTML = `w3m-modal, wcm-modal{ --wcm-z-index: 2147483647; --w3m-z-index:2147483647; }`;
      document.head.appendChild(w3mcss);

      setIsOpen(true);
      try {
        await connectAsync({ connector: createQrModalConnector() });
      } catch (err) {
        log('WalletConnect', err);
      }
      setIsOpen(false);

      // remove modal styling
      document.head.removeChild(w3mcss);
    },
  };
}
