import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  getLazyConnectorProperties,
  type lazyConnector,
} from '../src/connectors/lazyConnector';
import { getUnresolvedSdk } from '../src/connectors/lazyConnector/unresolvedSdk';
import { setUp } from './lazyWallets';

// Vite's stub under Yarn Plug'n'Play, as seen in a packed build
const vite =
  'Could not resolve "@coinbase/wallet-sdk" imported by "@wagmi/connectors".';
const unresolved = [
  vite,
  "Cannot find module '@walletconnect/ethereum-provider'",
  "@wagmi/connectors tried to access @safe-global/safe-apps-sdk (a peer dependency) but it isn't provided by its ancestors; this makes the require call ambiguous and unsound.",
  'Failed to resolve module specifier "@safe-global/safe-apps-provider". Relative references must start with either "/", "./", or "../".',
];
const otherFailures = [
  'Failed to fetch dynamically imported module: https://my.app/assets/sdk-BSf_TGZz.js',
  'Loading chunk 9523 failed.\n(error: https://my.app/_next/static/chunks/9523.22472f5e79987471.js)',
  'relay unreachable',
];

const failingWallet = (create: typeof lazyConnector, message: string) =>
  create({
    id: 'failing',
    name: 'Failing Wallet',
    type: 'mock',
    load: async () => {
      throw new Error(message);
    },
  });

// A fresh module graph, so the once-per-page log hasn't fired yet
const loadModules = async () => {
  vi.resetModules();
  const lazy = await import('../src/connectors/lazyConnector');
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  return { create: lazy.lazyConnector, error };
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('a wallet SDK that cannot be resolved', () => {
  it('is recognised in unresolved-module errors', () => {
    expect(
      unresolved.map((message) => getUnresolvedSdk(new Error(message)))
    ).toEqual([
      '@coinbase/wallet-sdk',
      '@walletconnect/ethereum-provider',
      '@safe-global/safe-apps-sdk',
      '@safe-global/safe-apps-provider',
    ]);
  });

  it("is recognised in an error's cause", () => {
    expect(
      getUnresolvedSdk(
        new Error('Coinbase Wallet failed', { cause: new Error(vite) })
      )
    ).toBe('@coinbase/wallet-sdk');
  });

  it('is not recognised in network or chunk errors', () => {
    for (const message of otherFailures) {
      expect(getUnresolvedSdk(new Error(message))).toBeUndefined();
    }
  });

  it("logs once per page, pointing at the Yarn Plug'n'Play fix", async () => {
    const { create, error } = await loadModules();
    const config = setUp(
      [failingWallet(create, vite), failingWallet(create, unresolved[1])],
      null
    );
    for (let attempt = 0; attempt < 2; attempt++) {
      for (const connector of config.connectors) {
        await expect(
          getLazyConnectorProperties(connector)!.load()
        ).rejects.toThrow('failed to load');
      }
    }
    expect(error).toHaveBeenCalledTimes(1);
    expect(error.mock.calls[0][0]).toContain(
      '@coinbase/wallet-sdk could not be resolved'
    );
    expect(error.mock.calls[0][0]).toContain('MIGRATION.md#yarn-plugnplay');
  });

  it('stays quiet for network and chunk errors', async () => {
    const { create, error } = await loadModules();
    const config = setUp(
      otherFailures.map((message) => failingWallet(create, message)),
      null
    );
    for (const connector of config.connectors) {
      await expect(
        getLazyConnectorProperties(connector)!.load()
      ).rejects.toThrow('Loading it again can work');
    }
    expect(error).not.toHaveBeenCalled();
  });
});
