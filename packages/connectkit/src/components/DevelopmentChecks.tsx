import { useEffect } from 'react';

import { useHasWalletConnect } from '../hooks/useConnectors';
import { warnWithoutWalletConnect } from '../connectorChecks';

const DevelopmentChecks = () => {
  const hasWalletConnect = useHasWalletConnect();

  useEffect(() => {
    if (hasWalletConnect) {
      return;
    }
    warnWithoutWalletConnect(
      "[ConnectKit] No WalletConnect connector is configured, so QR codes and mobile wallet links are off. To add them, pass walletConnectProjectId to getDefaultConfig, or list walletConnect() from 'connectkit/connectors/walletConnect' in your own connectors."
    );
  }, [hasWalletConnect]);

  return null;
};

export default DevelopmentChecks;
