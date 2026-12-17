import { routes } from '../../components/ConnectKit';
import type { WalletProps } from '../../wallets/useWallets';
import { isWalletConnectConnector } from '../../utils';

export const isShowingWalletConnectPage = ({
  route,
  connectorId,
  wallet,
}: {
  route: string;
  connectorId: string;
  wallet: WalletProps | null;
}) => {
  if (route === routes.MOBILECONNECTORS) {
    return true;
  }
  if (route !== routes.CONNECT) {
    return false;
  }
  if (isWalletConnectConnector(connectorId)) {
    return true;
  }
  const isMissingWalletWithQrCode =
    Boolean(wallet?.getWalletConnectDeeplink) && !wallet?.isInstalled;
  return isMissingWalletWithQrCode;
};
