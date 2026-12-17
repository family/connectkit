import { describe, expect, it } from 'vitest';
import type { Connector } from 'wagmi';
// Must load first: ConnectKit.tsx imported on its own hits its circular import before `routes` exists
import '../src/index';
import { routes } from '../src/components/ConnectKit';
import { isShowingWalletConnectPage } from '../src/hooks/connectors/walletConnectPage';
import type { WalletProps } from '../src/wallets/useWallets';

const fakeWallet = (overrides: Partial<WalletProps> = {}): WalletProps => ({
  id: 'wallet',
  connector: {} as Connector,
  ...overrides,
});

const getWalletConnectDeeplink = (uri: string) => `wallet://wc?uri=${uri}`;

describe('isShowingWalletConnectPage', () => {
  it('is true on the mobile wallets page', () => {
    expect(
      isShowingWalletConnectPage({
        route: routes.MOBILECONNECTORS,
        connectorId: 'injected',
        wallet: null,
      })
    ).toBe(true);
  });

  it('is false off the connect page, even for WalletConnect', () => {
    expect(
      isShowingWalletConnectPage({
        route: routes.CONNECTORS,
        connectorId: 'walletConnect',
        wallet: null,
      })
    ).toBe(false);
  });

  it('is true on the connect page for WalletConnect', () => {
    expect(
      isShowingWalletConnectPage({
        route: routes.CONNECT,
        connectorId: 'walletConnect',
        wallet: null,
      })
    ).toBe(true);
  });

  it('is true on the connect page for a missing wallet with a QR code', () => {
    expect(
      isShowingWalletConnectPage({
        route: routes.CONNECT,
        connectorId: 'wallet',
        wallet: fakeWallet({ getWalletConnectDeeplink }),
      })
    ).toBe(true);
  });

  it('is false on the connect page for an installed wallet', () => {
    expect(
      isShowingWalletConnectPage({
        route: routes.CONNECT,
        connectorId: 'wallet',
        wallet: fakeWallet({ getWalletConnectDeeplink, isInstalled: true }),
      })
    ).toBe(false);
  });

  it('is false on the connect page for a wallet with no QR code', () => {
    expect(
      isShowingWalletConnectPage({
        route: routes.CONNECT,
        connectorId: 'wallet',
        wallet: fakeWallet(),
      })
    ).toBe(false);
  });

  it('is false on the connect page for an unknown wallet', () => {
    expect(
      isShowingWalletConnectPage({
        route: routes.CONNECT,
        connectorId: 'unknown',
        wallet: null,
      })
    ).toBe(false);
  });
});
