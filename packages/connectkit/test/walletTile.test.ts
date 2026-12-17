import { describe, expect, it } from 'vitest';
import type { Connector } from 'wagmi';
import {
  canOpenWallet,
  getTileDeeplink,
} from '../src/components/Common/ConnectorList/walletTile';
import type { WalletProps } from '../src/wallets/useWallets';

const fakeWallet = (overrides: Partial<WalletProps> = {}): WalletProps => ({
  id: 'wallet',
  connector: {} as Connector,
  ...overrides,
});

const getWalletConnectDeeplink = (uri: string) => `wallet://wc?uri=${uri}`;

describe('canOpenWallet', () => {
  const missingWalletWithLink = fakeWallet({ getWalletConnectDeeplink });

  it('is true when WalletConnect is configured', () => {
    expect(
      canOpenWallet({
        wallet: missingWalletWithLink,
        isMobile: true,
        hasWalletConnect: true,
      })
    ).toBe(true);
  });

  it('is true on desktop without WalletConnect', () => {
    expect(
      canOpenWallet({
        wallet: missingWalletWithLink,
        isMobile: false,
        hasWalletConnect: false,
      })
    ).toBe(true);
  });

  it('is true on mobile without WalletConnect for an installed wallet', () => {
    expect(
      canOpenWallet({
        wallet: fakeWallet({ getWalletConnectDeeplink, isInstalled: true }),
        isMobile: true,
        hasWalletConnect: false,
      })
    ).toBe(true);
  });

  it('is true on mobile without WalletConnect for a wallet with no WalletConnect link', () => {
    expect(
      canOpenWallet({
        wallet: fakeWallet(),
        isMobile: true,
        hasWalletConnect: false,
      })
    ).toBe(true);
  });

  it('is false on mobile without WalletConnect for a missing wallet that opens through a WalletConnect link', () => {
    expect(
      canOpenWallet({
        wallet: missingWalletWithLink,
        isMobile: true,
        hasWalletConnect: false,
      })
    ).toBe(false);
  });
});

describe('getTileDeeplink', () => {
  it('is undefined without WalletConnect', () => {
    expect(
      getTileDeeplink({
        wallet: fakeWallet({ getWalletConnectDeeplink }),
        uri: 'wc:abc',
        isMobile: true,
        hasWalletConnect: false,
      })
    ).toBeUndefined();
  });

  it('links to a missing wallet on mobile', () => {
    expect(
      getTileDeeplink({
        wallet: fakeWallet({ getWalletConnectDeeplink }),
        uri: 'wc:abc',
        isMobile: true,
        hasWalletConnect: true,
      })
    ).toBe('wallet://wc?uri=wc:abc');
  });

  it('is undefined for an installed wallet on mobile', () => {
    expect(
      getTileDeeplink({
        wallet: fakeWallet({ getWalletConnectDeeplink, isInstalled: true }),
        uri: 'wc:abc',
        isMobile: true,
        hasWalletConnect: true,
      })
    ).toBeUndefined();
  });

  it('links on desktop only for a wallet that asks for it', () => {
    expect(
      getTileDeeplink({
        wallet: fakeWallet({
          getWalletConnectDeeplink,
          shouldDeeplinkDesktop: true,
        }),
        uri: 'wc:abc',
        isMobile: false,
        hasWalletConnect: true,
      })
    ).toBe('wallet://wc?uri=wc:abc');

    expect(
      getTileDeeplink({
        wallet: fakeWallet({ getWalletConnectDeeplink }),
        uri: 'wc:abc',
        isMobile: false,
        hasWalletConnect: true,
      })
    ).toBeUndefined();
  });

  it('builds the link with an empty uri until WalletConnect has one', () => {
    expect(
      getTileDeeplink({
        wallet: fakeWallet({ getWalletConnectDeeplink }),
        uri: undefined,
        isMobile: true,
        hasWalletConnect: true,
      })
    ).toBe('wallet://wc?uri=');
  });

  it('is undefined for a wallet with no WalletConnect link', () => {
    expect(
      getTileDeeplink({
        wallet: fakeWallet(),
        uri: 'wc:abc',
        isMobile: true,
        hasWalletConnect: true,
      })
    ).toBeUndefined();
  });
});
