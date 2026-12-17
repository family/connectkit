let warnedWithoutWalletConnect = false;

/** In development, warns once per page that WalletConnect is off, whichever part of ConnectKit notices first. */
export const warnWithoutWalletConnect = (message: string) => {
  if (process.env.NODE_ENV === 'production') {
    return;
  }
  if (warnedWithoutWalletConnect) {
    return;
  }
  warnedWithoutWalletConnect = true;
  console.warn(message);
};
