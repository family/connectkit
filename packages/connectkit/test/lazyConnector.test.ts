import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  type CreateConnectorFn,
  type Storage,
  createConnector,
  createStorage,
} from 'wagmi';
import { connect, disconnect, reconnect } from 'wagmi/actions';
import { mainnet } from 'wagmi/chains';

const wagmiSafe = vi.hoisted(() => vi.fn());
vi.mock('wagmi/connectors/safe', () => ({
  safe: Object.assign(wagmiSafe, { type: 'safe' }),
}));

import {
  LazyConnectorLoadError,
  getLazyConnectorProperties,
  lazyConnector,
} from '../src/connectors/lazyConnector';
import { safe } from '../src/connectors/safe';
import { stubWindow } from './fakeWindow';
import { account, lazyMock, mockWallet, setUp, settle } from './lazyWallets';

type RealConnector = ReturnType<CreateConnectorFn>;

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

// The page reloads: a new config on the same storage, with a wallet that still holds its session
const reload = async (
  storage: Storage | null,
  options: Parameters<typeof lazyMock>[0] = {}
) => {
  const wallet = lazyMock({ connected: true, ...options });
  const config = setUp([wallet.connector], storage);
  await settle(config);
  return { config, ...wallet };
};

const connectOnce = async (storage: Storage) => {
  const wallet = lazyMock();
  const config = setUp([wallet.connector], storage);
  await settle(config);
  await connect(config, { connector: config.connectors[0] });
  return { config, ...wallet };
};

const connectLoadedWallet = async () => {
  const createReal = mockWallet(false);
  let loaded: RealConnector | undefined;
  const { connector } = lazyMock({
    load: async () => (parameters) => {
      loaded = createReal(parameters);
      return loaded;
    },
  });
  const config = setUp([connector], null);
  await connect(config, { connector: config.connectors[0] });
  return { config, wallet: loaded! };
};

beforeEach(() => {
  stubWindow();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  wagmiSafe.mockReset();
});

describe('restoring a connection', () => {
  it('loads the wallet used last and reconnects it', async () => {
    const { storage } = memoryStorage({ key: 'custom', async: true });
    await connectOnce(storage);

    const { config, loads } = await reload(storage);
    expect(loads).toHaveBeenCalledTimes(1);
    const connections = await reconnect(config);
    expect(connections[0]?.accounts).toEqual([account]);
  });

  it('loads the wallet used last after a disconnect, without reconnecting it', async () => {
    const { storage, items } = memoryStorage();
    const { config } = await connectOnce(storage);
    await disconnect(config);
    expect(items.get('wagmi.recentConnectorId')).toBe('"lazyMock"');

    const next = await reload(storage, { connected: false });
    expect(next.loads).toHaveBeenCalledTimes(1);
    expect(await reconnect(next.config)).toEqual([]);
  });

  it('loads only the wallet used last, as after an upgrade from 1.x', async () => {
    const { storage, items } = memoryStorage();
    items.set('wagmi.recentConnectorId', '"second"');
    const first = lazyMock({ id: 'first', connected: true });
    const second = lazyMock({ id: 'second', connected: true });
    const config = setUp([first.connector, second.connector], storage);
    await settle(config);
    expect(first.loads).not.toHaveBeenCalled();
    expect(second.loads).toHaveBeenCalledTimes(1);
    const connections = await reconnect(config);
    expect(connections.map(({ connector }) => connector.id)).toEqual([
      'second',
    ]);
    expect(first.loads).not.toHaveBeenCalled();
  });

  it('loads again on the next visit after a failed load', async () => {
    const { storage } = memoryStorage();
    await connectOnce(storage);

    const failing = await reload(storage, {
      load: async () => {
        throw new Error('Failed to fetch dynamically imported module');
      },
    });
    expect(await reconnect(failing.config)).toEqual([]);

    const { config, loads } = await reload(storage);
    expect(loads).toHaveBeenCalledTimes(1);
    expect((await reconnect(config))[0]?.accounts).toEqual([account]);
  });

  it('loads nothing without storage', async () => {
    const { loads } = await reload(null);
    expect(loads).not.toHaveBeenCalled();
  });
});

describe('loading at setup', () => {
  beforeEach(() => {
    wagmiSafe.mockImplementation(() => mockWallet(true));
  });

  it('loads safe() at setup inside Safe{Wallet}, with no wallet used last', async () => {
    stubWindow('https://app.safe.global');
    const config = setUp([safe()], memoryStorage().storage);
    await settle(config);
    expect(wagmiSafe).toHaveBeenCalledTimes(1);
  });

  it('leaves safe() unloaded at setup in an iframe that is not Safe{Wallet}', async () => {
    stubWindow('https://other.app');
    const config = setUp([safe()], memoryStorage().storage);
    await settle(config);
    expect(wagmiSafe).not.toHaveBeenCalled();
  });

  it('leaves safe() unloaded at setup outside an iframe', async () => {
    const config = setUp([safe()], memoryStorage().storage);
    await settle(config);
    expect(wagmiSafe).not.toHaveBeenCalled();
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
    await settle(config);

    const failure = await connect(config, {
      connector: config.connectors[0],
    }).catch((error) => error);
    expect(failure).toBeInstanceOf(LazyConnectorLoadError);
    expect(failure.cause).toBeInstanceOf(Error);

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
    await settle(config);

    await expect(
      connect(config, { connector: config.connectors[0] })
    ).rejects.toBeInstanceOf(LazyConnectorLoadError);
    const result = await connect(config, { connector: config.connectors[0] });
    expect(result.accounts).toEqual([account]);
    expect(factories).toBe(2);
    expect(listeners).toHaveBeenCalledTimes(1);
  });

  it('connects after a failed preload, as when the modal opened on a slow network', async () => {
    let attempts = 0;
    const { connector } = lazyMock({
      load: async () => {
        attempts++;
        if (attempts === 1) {
          throw new Error('Failed to fetch dynamically imported module');
        }
        return mockWallet(false);
      },
    });
    const config = setUp([connector], null);
    await expect(
      getLazyConnectorProperties(config.connectors[0])!.load()
    ).rejects.toBeInstanceOf(LazyConnectorLoadError);
    const result = await connect(config, { connector: config.connectors[0] });
    expect(result.accounts).toEqual([account]);
  });
});

describe('hidden', () => {
  it('throws on connect, naming why', async () => {
    const config = setUp([safe()], null);
    await expect(
      connect(config, { connector: config.connectors[0] })
    ).rejects.toThrow("Safe can't connect");
  });

  it('does nothing on load', async () => {
    const config = setUp([safe()], null);
    await expect(
      getLazyConnectorProperties(config.connectors[0])!.load()
    ).resolves.toBeUndefined();
    expect(wagmiSafe).not.toHaveBeenCalled();
  });
});

describe('events from the loaded wallet', () => {
  it('reach wagmi when the wallet disconnects on its own', async () => {
    const { config, wallet } = await connectLoadedWallet();
    expect(config.state.status).toBe('connected');

    await wallet.onDisconnect();
    expect(config.state.status).toBe('disconnected');
    expect(config.state.connections.size).toBe(0);
  });

  it('reach wagmi when the wallet switches accounts', async () => {
    const { config, wallet } = await connectLoadedWallet();
    const other = '0x70997970C51812dc3A010C7d01b50e0d17dc79C8';

    wallet.onAccountsChanged([other]);
    expect(
      config.state.connections.get(config.connectors[0].uid)?.accounts
    ).toEqual([other]);
  });
});

describe('switchChain', () => {
  it('is left out with switchChain: false, as safe() sets', () => {
    const config = setUp(
      [
        lazyConnector({
          id: 'noSwitch',
          name: 'No Switch',
          type: 'mock',
          switchChain: false,
          load: async () => mockWallet(false),
        }),
      ],
      null
    );
    expect(config.connectors[0].switchChain).toBeUndefined();
  });

  it("calls the loaded wallet's switchChain by default", async () => {
    const { config, wallet } = await connectLoadedWallet();
    const switchChain = vi.spyOn(wallet, 'switchChain');

    const chain = await config.connectors[0].switchChain!({
      chainId: mainnet.id,
    });
    expect(chain.id).toBe(mainnet.id);
    expect(switchChain).toHaveBeenCalledWith({ chainId: mainnet.id });
  });
});
