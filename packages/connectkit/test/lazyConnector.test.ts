import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  type CreateConnectorFn,
  type Storage,
  createConfig,
  createConnector,
  createStorage,
  http,
  mock,
} from 'wagmi';
import { connect, disconnect, reconnect } from 'wagmi/actions';
import { mainnet } from 'wagmi/chains';

const wagmiWalletConnect = vi.hoisted(() => vi.fn());
const wagmiCoinbaseWallet = vi.hoisted(() => vi.fn());
vi.mock('wagmi/connectors/walletConnect', () => ({
  walletConnect: Object.assign(wagmiWalletConnect, { type: 'walletConnect' }),
}));
vi.mock('wagmi/connectors/coinbaseWallet', () => ({
  coinbaseWallet: Object.assign(wagmiCoinbaseWallet, {
    type: 'coinbaseWallet',
  }),
}));

import {
  LazyConnectorLoadError,
  getLazyConnectorProperties,
  lazyConnector,
} from '../src/connectors/lazyConnector';
import { walletConnect } from '../src/connectors/walletConnect';
import { coinbaseWallet } from '../src/connectors/coinbaseWallet';
import { safe } from '../src/connectors/safe';
import getDefaultConfig from '../src/defaultConfig';

const account = '0xd2135CfB216b74109775236E36d4b433F1DF507B';

type FakeWindow = {
  parent: unknown;
  location: { origin: string; ancestorOrigins?: string[] };
};

const stubWindow = (parentOrigin?: string) => {
  const fakeWindow: FakeWindow = {
    parent: undefined,
    location: {
      origin: 'https://my.app',
      ancestorOrigins: parentOrigin ? [parentOrigin] : undefined,
    },
  };
  fakeWindow.parent = parentOrigin ? {} : fakeWindow;
  vi.stubGlobal('window', fakeWindow);
  vi.stubGlobal('document', { referrer: '' });
};

const memoryStorage = ({
  key,
  async = false,
}: { key?: string; async?: boolean } = {}) => {
  const items = new Map<string, string>();
  const base = {
    getItem: (name: string) => {
      const value = items.get(name) ?? null;
      return async ? Promise.resolve(value) : value;
    },
    setItem: (name: string, value: string) => {
      items.set(name, value);
      return async ? Promise.resolve() : undefined;
    },
    removeItem: (name: string) => {
      items.delete(name);
      return async ? Promise.resolve() : undefined;
    },
  };
  return { items, storage: createStorage({ key, storage: base }) };
};

const mockWallet = (connected: boolean) =>
  mock({
    accounts: [account],
    features: { defaultConnected: connected, reconnect: true },
  });

const lazyMock = ({
  id = 'lazyMock',
  connected = false,
  load,
}: {
  id?: string;
  connected?: boolean;
  load?: () => Promise<CreateConnectorFn>;
} = {}) => {
  const loads = vi.fn(load ?? (async () => mockWallet(connected)));
  const connector = lazyConnector({
    id,
    name: 'Lazy Mock',
    type: 'mock',
    load: loads,
  });
  return { connector, loads };
};

const setUp = (connectors: CreateConnectorFn[], storage: Storage | null) =>
  createConfig({
    chains: [mainnet],
    connectors,
    storage,
    transports: { [mainnet.id]: http() },
    multiInjectedProviderDiscovery: false,
  });

// Lets every connector's async setup run
const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

// The page reloads: a new config on the same storage, with a wallet that still holds its session
const reload = async (
  storage: Storage | null,
  options: Parameters<typeof lazyMock>[0] = {}
) => {
  const wallet = lazyMock({ connected: true, ...options });
  const config = setUp([wallet.connector], storage);
  await settle();
  return { config, ...wallet };
};

const connectOnce = async (storage: Storage) => {
  const wallet = lazyMock();
  const config = setUp([wallet.connector], storage);
  await settle();
  await connect(config, { connector: config.connectors[0] });
  await settle();
  return { config, ...wallet };
};

beforeEach(() => {
  stubWindow();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  wagmiWalletConnect.mockReset();
  wagmiCoinbaseWallet.mockReset();
});

describe('restoring a connection', () => {
  it("loads from wagmi's stored connections", async () => {
    const { storage, items } = memoryStorage();
    await connectOnce(storage);
    items.delete('wagmi.connectkit.connected.lazyMock');

    const { config, loads } = await reload(storage);
    expect(loads).toHaveBeenCalledTimes(1);
    const connections = await reconnect(config);
    expect(connections[0]?.accounts).toEqual([account]);
  });

  it("loads from ConnectKit's mark after wagmi's connections were emptied", async () => {
    const { storage, items } = memoryStorage({ key: 'custom', async: true });
    await connectOnce(storage);
    expect(items.get('custom.connectkit.connected.lazyMock')).toBe('true');
    items.delete('custom.store');

    const { config, loads } = await reload(storage);
    expect(loads).toHaveBeenCalledTimes(1);
    const connections = await reconnect(config);
    expect(connections[0]?.accounts).toEqual([account]);
  });

  it('loads nothing after an explicit disconnect', async () => {
    const { storage, items } = memoryStorage();
    const { config } = await connectOnce(storage);
    await disconnect(config);
    await settle();
    expect(items.has('wagmi.connectkit.connected.lazyMock')).toBe(false);
    expect(items.get('wagmi.recentConnectorId')).toBe('"lazyMock"');

    const { loads } = await reload(storage);
    expect(loads).not.toHaveBeenCalled();
  });

  it('clears the mark when the loaded wallet is no longer authorized', async () => {
    const { storage, items } = memoryStorage();
    await connectOnce(storage);
    items.delete('wagmi.store');

    const { config, loads } = await reload(storage, { connected: false });
    expect(loads).toHaveBeenCalledTimes(1);
    expect(await reconnect(config)).toEqual([]);
    expect(items.has('wagmi.connectkit.connected.lazyMock')).toBe(false);
  });

  it('keeps the mark when the load fails, and loads again on the next visit', async () => {
    const { storage, items } = memoryStorage();
    await connectOnce(storage);
    items.delete('wagmi.store');

    const failing = await reload(storage, {
      load: async () => {
        throw new Error('Failed to fetch dynamically imported module');
      },
    });
    expect(await reconnect(failing.config)).toEqual([]);
    expect(items.get('wagmi.connectkit.connected.lazyMock')).toBe('true');

    const { config, loads } = await reload(storage);
    expect(loads).toHaveBeenCalledTimes(1);
    expect((await reconnect(config))[0]?.accounts).toEqual([account]);
  });

  it('behaves as before without storage', async () => {
    const { loads } = await reload(null);
    expect(loads).not.toHaveBeenCalled();
  });
});

describe('first visit after an upgrade from 1.x', () => {
  const seedUpgrade = (recentConnectorId: string) => {
    const memory = memoryStorage();
    memory.items.set('wagmi.recentConnectorId', `"${recentConnectorId}"`);
    // wagmi 2's store version: 3.x drops it
    memory.items.set(
      'wagmi.store',
      JSON.stringify({
        state: { connections: { __type: 'Map', value: [] } },
        version: 2,
      })
    );
    return memory;
  };

  it('loads the wallet wagmi used last, once, and every wallet set up together agrees', async () => {
    const { storage, items } = seedUpgrade('second');
    const first = lazyMock({ id: 'first', connected: true });
    const second = lazyMock({ id: 'second', connected: true });
    setUp([first.connector, second.connector], storage);
    await settle();
    expect(first.loads).not.toHaveBeenCalled();
    expect(second.loads).toHaveBeenCalledTimes(1);
    expect(items.get('wagmi.connectkit.visited')).toBe('true');

    const next = await reload(storage, { id: 'second', connected: false });
    expect(next.loads).not.toHaveBeenCalled();
  });
});

describe('loading', () => {
  it('retries a failed load and keeps one working instance', async () => {
    let attempts = 0;
    const instances = vi.fn();
    const { connector } = lazyMock({
      load: async () => {
        attempts++;
        if (attempts === 1) {
          throw new Error('Failed to fetch dynamically imported module');
        }
        const real = mockWallet(false);
        return (parameters) => {
          instances();
          return real(parameters);
        };
      },
    });
    const config = setUp([connector], memoryStorage().storage);
    await settle();

    const failure = await connect(config, {
      connector: config.connectors[0],
    }).catch((error) => error);
    expect(failure).toBeInstanceOf(LazyConnectorLoadError);
    expect(failure.missingSdk).toBeUndefined();
    expect(failure.message).not.toContain('npm install');

    await connect(config, { connector: config.connectors[0] });
    await config.connectors[0].getChainId();
    expect(instances).toHaveBeenCalledTimes(1);
  });

  it('builds a fresh instance when the provider promise rejected, as WalletConnect caches it', async () => {
    let factories = 0;
    const listeners = vi.fn();
    const fakeWalletConnect = () => {
      factories++;
      const failsOnce = factories === 1;
      let providerPromise: Promise<unknown> | undefined;
      const inner = mockWallet(false);
      return createConnector((config) => {
        const base = inner(config);
        return {
          ...base,
          async setup() {
            await base.setup?.();
            const provider = await this.getProvider().catch(() => null);
            if (provider) {
              listeners();
            }
          },
          async getProvider() {
            providerPromise ??= failsOnce
              ? Promise.reject(new Error('relay unreachable'))
              : base.getProvider();
            return providerPromise;
          },
        };
      });
    };
    const { connector } = lazyMock({ load: async () => fakeWalletConnect() });
    const config = setUp([connector], memoryStorage().storage);
    await settle();

    await expect(
      connect(config, { connector: config.connectors[0] })
    ).rejects.toBeInstanceOf(LazyConnectorLoadError);
    const result = await connect(config, { connector: config.connectors[0] });
    expect(result.accounts).toEqual([account]);
    expect(factories).toBe(2);
    expect(listeners).toHaveBeenCalledTimes(1);
  });

  it('names the install command only when the SDK is missing', async () => {
    const missing = lazyConnector({
      id: 'missing',
      name: 'Missing',
      type: 'mock',
      sdk: ['@example/sdk'],
      load: async () => {
        throw Object.assign(new Error("Cannot find module '@example/sdk'"), {
          code: 'MODULE_NOT_FOUND',
        });
      },
    });
    const config = setUp([missing], null);
    const error = await connect(config, {
      connector: config.connectors[0],
    }).catch((error) => error);
    expect(error.missingSdk).toEqual(['@example/sdk']);
    expect(error.message).toContain('npm install @example/sdk');
  });
});

describe('hidden', () => {
  it('throws on connect, ignores load, and getDefaultConfig leaves it out', async () => {
    const hiddenSafe = safe();
    const config = setUp([hiddenSafe], null);
    await expect(
      connect(config, { connector: config.connectors[0] })
    ).rejects.toThrow("Safe can't connect");
    await expect(
      getLazyConnectorProperties(config.connectors[0])!.load()
    ).resolves.toBeUndefined();

    const parameters = getDefaultConfig({
      appName: 'App',
      connectors: [hiddenSafe],
    });
    expect(parameters.connectors).toEqual([]);
  });

  it('goes first inside Safe{Wallet}', () => {
    stubWindow('https://app.safe.global');
    const other = lazyMock().connector;
    const insideSafe = safe();
    const parameters = getDefaultConfig({
      appName: 'App',
      connectors: [other, insideSafe],
    });
    expect(parameters.connectors).toEqual([insideSafe, other]);
  });
});

describe('app details from getDefaultConfig', () => {
  const load = async (connectors: CreateConnectorFn[]) => {
    const config = setUp(connectors, null);
    await getLazyConnectorProperties(config.connectors[0])!.load();
  };

  beforeEach(() => {
    wagmiWalletConnect.mockImplementation(() => mockWallet(false));
    wagmiCoinbaseWallet.mockImplementation(() => mockWallet(false));
  });

  it("uses the wallet's own options over getDefaultConfig's", async () => {
    const parameters = getDefaultConfig({
      appName: 'App',
      appIcon: 'https://my.app/icon.png',
      walletConnectProjectId: 'from-config',
      coinbaseWalletPreference: { options: 'smartWalletOnly' },
      connectors: [
        walletConnect({ projectId: 'own' }),
        coinbaseWallet({ appName: 'Own name' }),
      ],
    });
    const [wc, cb] = parameters.connectors!;
    await load([wc]);
    await load([cb]);

    expect(wagmiWalletConnect).toHaveBeenCalledWith(
      expect.objectContaining({ projectId: 'own', metadata: undefined })
    );
    expect(wagmiCoinbaseWallet).toHaveBeenCalledWith(
      expect.objectContaining({
        appName: 'Own name',
        appLogoUrl: 'https://my.app/icon.png',
        preference: { options: 'smartWalletOnly' },
      })
    );
  });

  it('fills WalletConnect metadata only when all four app details are set', async () => {
    const parameters = getDefaultConfig({
      appName: 'App',
      appIcon: 'https://my.app/icon.png',
      appDescription: 'An app',
      appUrl: 'https://my.app',
      walletConnectProjectId: 'from-config',
      connectors: [walletConnect()],
    });
    await load(parameters.connectors as CreateConnectorFn[]);
    expect(wagmiWalletConnect).toHaveBeenCalledWith(
      expect.objectContaining({
        projectId: 'from-config',
        metadata: {
          name: 'App',
          description: 'An app',
          url: 'https://my.app',
          icons: ['https://my.app/icon.png'],
        },
      })
    );
  });

  it('works without getDefaultConfig when the options are passed, and fails clearly when one is missing', async () => {
    await load([walletConnect({ projectId: 'own' })]);
    expect(wagmiWalletConnect).toHaveBeenCalledWith(
      expect.objectContaining({ projectId: 'own' })
    );
    expect(() => setUp([walletConnect()], null)).toThrow(
      'walletConnect() needs a project id'
    );
    expect(() => setUp([coinbaseWallet()], null)).toThrow(
      'coinbaseWallet() needs an appName'
    );
  });
});

describe('options without their wallet', () => {
  it('throws in development', () => {
    expect(() =>
      getDefaultConfig({ appName: 'App', walletConnectProjectId: 'id' })
    ).toThrow('connectkit/connectors/walletConnect');
    expect(() =>
      getDefaultConfig({
        appName: 'App',
        coinbaseWalletPreference: { options: 'all' },
      })
    ).toThrow('connectkit/connectors/coinbaseWallet');
  });

  it('logs once in production', () => {
    vi.stubEnv('NODE_ENV', 'production');
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    getDefaultConfig({ appName: 'App', walletConnectProjectId: 'prod-id' });
    getDefaultConfig({ appName: 'App', walletConnectProjectId: 'prod-id' });
    expect(error).toHaveBeenCalledTimes(1);
    expect(error.mock.calls[0][0]).toContain('MIGRATION.md');
  });

  it('accepts a plain wagmi WalletConnect connector', () => {
    const plainWalletConnect = createConnector((config) => ({
      ...mockWallet(false)(config),
      id: 'walletConnect',
      name: 'WalletConnect',
      type: 'walletConnect',
    }));
    expect(() =>
      getDefaultConfig({
        appName: 'App',
        walletConnectProjectId: 'id',
        connectors: [plainWalletConnect],
      })
    ).not.toThrow();
  });

  it('logs inside Safe{Wallet} without a Safe connector', () => {
    stubWindow('https://app.safe.global');
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    getDefaultConfig({ appName: 'App', connectors: [lazyMock().connector] });
    expect(error.mock.calls[0][0]).toContain('connectkit/connectors/safe');
  });
});
