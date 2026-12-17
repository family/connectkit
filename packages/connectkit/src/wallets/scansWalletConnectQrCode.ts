import type { WalletProps } from './useWallets';

/** A wallet that isn't installed connects through WalletConnect's QR code, when the config has WalletConnect. */
export const scansWalletConnectQrCode = (
  wallet: WalletProps | null | undefined,
  hasWalletConnect: boolean
) =>
  hasWalletConnect &&
  !!wallet &&
  !wallet.isInstalled &&
  !!wallet.getWalletConnectDeeplink;
