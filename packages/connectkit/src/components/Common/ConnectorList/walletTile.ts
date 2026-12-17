import type { WalletProps } from '../../../wallets/useWallets';

export const canOpenWallet = ({
  wallet,
  isMobile,
  hasWalletConnect,
}: {
  wallet: WalletProps;
  isMobile: boolean;
  hasWalletConnect: boolean;
}) => {
  if (hasWalletConnect) {
    return true;
  }
  const isDesktop = !isMobile;
  if (isDesktop) {
    return true;
  }
  if (wallet.isInstalled) {
    return true;
  }
  const needsWalletConnectLink = Boolean(wallet.getWalletConnectDeeplink);
  return !needsWalletConnectLink;
};

export const getTileDeeplink = ({
  wallet,
  uri,
  isMobile,
  hasWalletConnect,
}: {
  wallet: WalletProps;
  uri: string | undefined;
  isMobile: boolean;
  hasWalletConnect: boolean;
}) => {
  if (!hasWalletConnect) {
    return undefined;
  }
  const isMissingOnMobile = isMobile && !wallet.isInstalled;
  const linksOnDesktop = !isMobile && Boolean(wallet.shouldDeeplinkDesktop);
  if (isMissingOnMobile || linksOnDesktop) {
    return wallet.getWalletConnectDeeplink?.(uri ?? '');
  }
  return undefined;
};
