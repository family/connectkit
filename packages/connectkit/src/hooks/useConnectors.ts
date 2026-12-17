import { getLazyConnectorProperties } from '../connectors/lazyConnector';
import { type Connector, useConnectors as useWagmiConnectors } from 'wagmi';

export function useConnectors() {
  const connectors = useWagmiConnectors();
  return connectors ?? [];
}

export function useConnector(id: string, uuid?: string) {
  const connectors = useConnectors();
  if (id === 'injected' && uuid) {
    return connectors.find((c) => c.id === id && c.name === uuid) as Connector;
  } else if (id === 'injected') {
    return connectors.find(
      (c) => c.id === id && c.name.includes('Injected')
    ) as Connector;
  }
  return connectors.find((c) => c.id === id);
}

export function useAaveAccountConnector() {
  return useConnector('aaveAccountProvider');
}

export function useInjectedConnector(uuid?: string) {
  /*
  options: {
    shimDisconnect: true,
    name: (
      detectedName: string | string[] // Detects the name of the injected wallet
    ) =>
      `Injected (${
        typeof detectedName === 'string'
          ? detectedName
          : detectedName.join(', ')
      })`,
  }
  */
  return useConnector('injected', uuid);
}
export function useWalletConnectConnector() {
  /*
  options: {
    qrcode: false,
    // or
    showQrModal: false,
  }
  */
  const connector = useConnector('walletConnect');
  if (getLazyConnectorProperties(connector)?.hidden) {
    return undefined;
  }
  return connector;
}
/** False when the config has no WalletConnect connector: no QR codes or mobile wallet links. */
export function useHasWalletConnect() {
  return !!useWalletConnectConnector();
}
export function useCoinbaseWalletConnector() {
  /*
  options: {
    headlessMode: true,
  }
  */
  return useConnector('coinbaseWalletSDK');
}
export function useMetaMaskConnector() {
  /*
  options: {
    shimDisconnect: true,
    shimChainChangedDisconnect: true,
    UNSTABLE_shimOnConnectSelectAccount: true,
  }
  */
  return useConnector('metaMask');
}
