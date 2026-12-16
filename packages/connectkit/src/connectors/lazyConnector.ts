import {
  type CreateConnectorFn,
  createConnector,
  SwitchChainNotSupportedError,
  version as wagmiVersion,
} from 'wagmi';
import type { CoinbaseWalletParameters } from 'wagmi/connectors/coinbaseWallet';

type ConnectorParameters = Parameters<CreateConnectorFn>[0];
type RealConnector = ReturnType<CreateConnectorFn> & {
  emitter: ConnectorParameters['emitter'];
  uid: string;
};
type Storage = NonNullable<ConnectorParameters['storage']>;

/**
 * What a lazy connector adds to its wagmi connector, under `connectkit`.
 * ConnectKit's modal reads it; apps can call `load` to warm a wallet up.
 */
export type LazyConnectorProperties = {
  /** Imports and sets up the real connector. Safe to call more than once; does nothing while `hidden`. */
  load(): Promise<void>;
  /** ConnectKit loads it as soon as its modal opens. */
  loadOnModalOpen: boolean;
  /** Left out of ConnectKit's wallet list. */
  hidden: boolean;
  /** For WalletConnect: the same connector, with WalletConnect's own QR modal. */
  createQrModalConnector?: () => CreateConnectorFn;
};

/**
 * App details `getDefaultConfig` hands to ConnectKit's wallets. A wallet's own
 * options win over them.
 */
export type LazyConnectorContext = {
  appName?: string;
  appIcon?: string;
  appDescription?: string;
  appUrl?: string;
  walletConnectProjectId?: string;
  coinbaseWalletPreference?: CoinbaseWalletParameters['preference'];
};

type LazyConnectorParameters = {
  id: string;
  name: string;
  type: string;
  icon?: string;
  rdns?: string | readonly string[];
  load: (context: LazyConnectorContext) => Promise<CreateConnectorFn>;
  /** Throws when an option the wallet needs is missing. Runs when the wagmi config is created. */
  validate?: (context: LazyConnectorContext) => void;
  loadOnModalOpen?: boolean;
  /** Loads at setup even without a stored connection, e.g. Safe inside its iframe. */
  loadAtSetup?: boolean;
  hidden?: boolean;
  /** Why `connect()` throws while `hidden`. */
  hiddenReason?: string;
  /** False when the real connector can't switch chains (Safe), so wagmi reports it as unsupported. */
  switchChain?: boolean;
  /** The optional packages the real connector imports, named in the error when they're missing. */
  sdk?: readonly string[];
  /** Imports the SDK alone, to check in development that it's installed. */
  importSdk?: () => Promise<unknown>;
  createQrModalConnector?: (context: LazyConnectorContext) => CreateConnectorFn;
};

export class LazyConnectorLoadError extends Error {
  override name = 'LazyConnectorLoadError';
  constructor(
    message: string,
    readonly cause: unknown,
    /** The packages to install, when the SDK isn't installed. */
    readonly missingSdk?: readonly string[]
  ) {
    super(message);
  }
}

const lazyConnectorIds = new WeakMap<CreateConnectorFn, string>();
const lazyConnectorContexts = new WeakMap<
  CreateConnectorFn,
  LazyConnectorContext
>();
const hiddenLazyConnectors = new WeakSet<CreateConnectorFn>();
const lazyConnectorsLoadingAtSetup = new WeakSet<CreateConnectorFn>();

/** The id of a ConnectKit lazy connector function, before wagmi sets it up. */
export const getLazyConnectorId = (connector: CreateConnectorFn) =>
  lazyConnectorIds.get(connector);

export const isHiddenLazyConnector = (connector: CreateConnectorFn) =>
  hiddenLazyConnectors.has(connector);

export const loadsAtSetup = (connector: CreateConnectorFn) =>
  lazyConnectorsLoadingAtSetup.has(connector);

/** Gives a ConnectKit lazy connector the app details it falls back to. Does nothing for other connectors. */
export const setLazyConnectorContext = (
  connector: CreateConnectorFn,
  context: LazyConnectorContext
) => {
  if (!lazyConnectorIds.has(connector)) {
    return;
  }
  lazyConnectorContexts.set(connector, context);
};

const moduleNotFoundPattern =
  /Cannot find (module|package)|Failed to resolve module specifier|Module not found|Could not resolve|Failed to resolve import/i;

// Chunk and network failures ("Failed to fetch dynamically imported module", ChunkLoadError) don't match: a retry can heal them
const isModuleNotFoundError = (error: unknown): boolean => {
  let current = error as { code?: unknown; message?: unknown; cause?: unknown };
  for (let depth = 0; current && depth < 5; depth++) {
    if (
      current.code === 'MODULE_NOT_FOUND' ||
      current.code === 'ERR_MODULE_NOT_FOUND'
    ) {
      return true;
    }
    if (
      typeof current.message === 'string' &&
      moduleNotFoundPattern.test(current.message)
    ) {
      return true;
    }
    current = current.cause as typeof current;
  }
  return false;
};

const getMissingSdkMessage = (
  name: string,
  packages: readonly string[]
) =>
  `${name} needs ${packages.join(
    ' and '
  )}, which isn't installed. Run: npm install ${packages.join(' ')}`;

// @wagmi/core versions the store by its major, or the number of a 0.0.0-canary-<n> release, and drops connections stored under another.
// wagmi pins @wagmi/core and releases with the same major and canary number; @wagmi/core itself isn't a dependency ConnectKit can import.
const canaryPrefix = '0.0.0-canary-';
const storeVersion = wagmiVersion.startsWith(canaryPrefix)
  ? Number.parseInt(wagmiVersion.slice(canaryPrefix.length), 10)
  : Number.parseInt(wagmiVersion, 10);

// Reads synchronously where the storage can: a new wagmi config can rewrite `store` before a deferred read runs
const getItem = async (storage: Storage, key: string): Promise<unknown> => {
  try {
    return await (storage.getItem as (key: string) => unknown)(key);
  } catch {
    return null;
  }
};
const setItem = async (storage: Storage, key: string, value: unknown) => {
  try {
    await (storage.setItem as (key: string, value: unknown) => unknown)(
      key,
      value
    );
  } catch {}
};
const removeItem = async (storage: Storage, key: string) => {
  try {
    await (storage.removeItem as (key: string) => unknown)(key);
  } catch {}
};

// wagmi persists its connections under `store` through the config's storage
const hasStoredConnection = async (storage: Storage, connectorId: string) => {
  const store = (await getItem(storage, 'store')) as any;
  if (store?.version !== storeVersion) {
    return false;
  }
  const connections = store?.state?.connections;
  const entries: [string, any][] =
    connections instanceof Map
      ? Array.from(connections.entries())
      : connections?.value ?? [];
  return entries.some(([, value]) => value?.connector?.id === connectorId);
};

const connectedKey = (connectorId: string) =>
  `connectkit.connected.${connectorId}`;
const visitedKey = 'connectkit.visited';

const firstVisits = new WeakMap<Storage, Promise<boolean>>();

// wagmi sets up a config's connectors in one synchronous loop: they share one read, so the flag written after it can't change their answer
const isFirstVisit = (storage: Storage) => {
  let firstVisit = firstVisits.get(storage);
  if (!firstVisit) {
    queueMicrotask(() => firstVisits.delete(storage));
    firstVisit = (async () => {
      if (await getItem(storage, visitedKey)) {
        return false;
      }
      await setItem(storage, visitedKey, true);
      return true;
    })();
    firstVisits.set(storage, firstVisit);
  }
  return firstVisit;
};

// wagmi keeps `recentConnectorId` after a disconnect, so it counts only on the first visit, for sessions from ConnectKit 1.x
const hadConnection = async (storage: Storage, connectorId: string) => {
  const [connected, stored, firstVisit] = await Promise.all([
    getItem(storage, connectedKey(connectorId)),
    hasStoredConnection(storage, connectorId),
    isFirstVisit(storage),
  ]);
  if (connected || stored) {
    return true;
  }
  if (!firstVisit) {
    return false;
  }
  return (await getItem(storage, 'recentConnectorId')) === connectorId;
};

/**
 * A connector whose implementation loads only once something needs it: a
 * connect call, `load()`, a connection to restore, or ConnectKit's modal
 * opening when `loadOnModalOpen` is set. Until then it reports no provider, so
 * wagmi's reconnect skips it without loading its SDK.
 *
 * A connection to restore is one in wagmi's stored connections, or one
 * ConnectKit marked when the wallet connected and that no disconnect cleared.
 *
 * The real connector shares this connector's emitter and uid, so the events
 * it emits reach wagmi as this connector's own.
 */
export const lazyConnector = ({
  id,
  name,
  type,
  icon,
  rdns,
  load,
  validate,
  loadOnModalOpen = false,
  loadAtSetup = false,
  hidden = false,
  hiddenReason = 'it is hidden on this page',
  switchChain: canSwitchChain = true,
  sdk,
  importSdk,
  createQrModalConnector,
}: LazyConnectorParameters) => {
  const getContext = () => lazyConnectorContexts.get(connectorFn) ?? {};

  const connectorFn = createConnector<
    unknown,
    { connectkit: LazyConnectorProperties }
  >((config) => {
    validate?.(getContext());

    const { storage } = config;
    const markConnected = async () => {
      if (storage) {
        await setItem(storage, connectedKey(id), true);
      }
    };
    const markDisconnected = async () => {
      if (storage) {
        await removeItem(storage, connectedKey(id));
      }
    };

    // Listening on the emitter instead would change the listener counts wagmi reads to attach its own listeners
    const emitter = new Proxy(config.emitter, {
      get(target, property) {
        if (property === 'emit') {
          return (event: string, ...data: unknown[]) => {
            if (event === 'connect') {
              void markConnected();
            } else if (event === 'disconnect') {
              void markDisconnected();
            }
            return (target.emit as (...args: unknown[]) => void)(
              event,
              ...data
            );
          };
        }
        const value = Reflect.get(target, property, target);
        return typeof value === 'function' ? value.bind(target) : value;
      },
    });

    const realConfig = new Proxy(config, {
      get(target, property) {
        if (property === 'emitter') {
          return emitter;
        }
        return Reflect.get(target, property, target);
      },
    });

    // Kept across retries once set up, so a retry doesn't stack another SDK instance's listeners
    let instance: Promise<RealConnector> | undefined;
    // The instance once its provider has loaded
    let real: Promise<RealConnector> | undefined;
    let requested = false;
    let retriedAuthorization = false;
    let settled: Promise<void> = Promise.resolve();

    const createInstance = () => {
      instance ??= load(getContext())
        .then(async (createReal) => {
          const connector = Object.assign(createReal(realConfig), {
            emitter: config.emitter,
            uid: config.emitter.uid,
          }) as RealConnector;
          await connector.setup?.();
          return connector;
        })
        .catch((error: unknown) => {
          instance = undefined;
          throw error;
        });
      return instance;
    };

    const activate = (): Promise<RealConnector> => {
      requested = true;
      real ??= createInstance()
        .then(async (connector) => {
          try {
            // Coinbase loads its SDK in getProvider, and on Safari its popup has to open straight from the click
            await connector.getProvider();
          } catch (error) {
            // WalletConnect keeps its rejected provider promise, so only a new instance retries. One without a provider has attached no listeners.
            instance = undefined;
            throw error;
          }
          return connector;
        })
        .catch((error: unknown) => {
          real = undefined;
          if (sdk && isModuleNotFoundError(error)) {
            throw new LazyConnectorLoadError(
              getMissingSdkMessage(name, sdk),
              error,
              sdk
            );
          }
          const reason = error instanceof Error ? ` (${error.message})` : '';
          throw new LazyConnectorLoadError(
            `${name} failed to load${reason}. Loading it again can work.`,
            error
          );
        });
      return real;
    };

    const checkSdk = () => {
      if (!importSdk || !sdk || hidden || typeof window === 'undefined') {
        return;
      }
      importSdk().catch((error: unknown) => {
        if (isModuleNotFoundError(error)) {
          console.error(`[ConnectKit] ${getMissingSdkMessage(name, sdk)}`);
        }
      });
    };

    return {
      id,
      name,
      type,
      icon,
      rdns,
      connectkit: {
        load: async () => {
          if (hidden) {
            return;
          }
          await activate();
        },
        loadOnModalOpen,
        hidden,
        createQrModalConnector:
          createQrModalConnector &&
          (() => createQrModalConnector(getContext())),
      },
      async setup() {
        if (process.env.NODE_ENV !== 'production') {
          checkSdk();
        }
        settled = (async () => {
          if (hidden || typeof window === 'undefined') {
            return;
          }
          const restore = !!storage && (await hadConnection(storage, id));
          if (loadAtSetup || restore) {
            await activate().catch(() => {});
          }
        })();
        await settled;
      },
      async connect<withCapabilities extends boolean = false>(parameters?: {
        chainId?: number;
        isReconnecting?: boolean;
        withCapabilities?: withCapabilities | boolean;
      }) {
        if (hidden) {
          throw new Error(
            `[ConnectKit] ${name} can't connect: ${hiddenReason}.`
          );
        }
        const connector = await activate();
        const result = await connector.connect<withCapabilities>(parameters);
        await markConnected();
        return result;
      },
      async disconnect() {
        await markDisconnected();
        if (!real) {
          return;
        }
        await (await real).disconnect();
      },
      async getAccounts() {
        return (await activate()).getAccounts();
      },
      async getChainId() {
        return (await activate()).getChainId();
      },
      async getProvider(parameters) {
        await settled;
        // A requested connector retries a failed load here, or ConnectKit falls back to its QR screen
        if (!real && !requested) {
          return undefined;
        }
        return (await activate()).getProvider(parameters);
      },
      async isAuthorized() {
        await settled;
        let connector: RealConnector;
        if (real) {
          connector = await real;
        } else if (requested && !retriedAuthorization) {
          // A requested load that failed (Safe's 10 ms getInfo timeout during page load) gets one more try
          retriedAuthorization = true;
          try {
            connector = await activate();
          } catch {
            return false;
          }
        } else {
          return false;
        }
        const authorized = await connector.isAuthorized();
        // The wallet ended the session. A failed load returns above and keeps the mark, so the next visit tries again
        if (!authorized) {
          await markDisconnected();
        }
        return authorized;
      },
      onAccountsChanged(accounts) {
        void real?.then((connector) => connector.onAccountsChanged(accounts));
      },
      onChainChanged(chainId) {
        void real?.then((connector) => connector.onChainChanged(chainId));
      },
      onDisconnect(error) {
        void real?.then((connector) => connector.onDisconnect(error));
      },
      ...(canSwitchChain && {
        async switchChain(
          parameters: Parameters<NonNullable<RealConnector['switchChain']>>[0]
        ) {
          const connector = await activate();
          if (!connector.switchChain) {
            throw new SwitchChainNotSupportedError({ connector });
          }
          return connector.switchChain(parameters);
        },
      }),
    };
  });
  lazyConnectorIds.set(connectorFn, id);
  if (hidden) {
    hiddenLazyConnectors.add(connectorFn);
  }
  if (loadAtSetup) {
    lazyConnectorsLoadingAtSetup.add(connectorFn);
  }
  return connectorFn;
};

export const getLazyConnectorProperties = (
  connector: object | undefined
): LazyConnectorProperties | undefined => {
  const properties = (connector as { connectkit?: LazyConnectorProperties })
    ?.connectkit;
  if (typeof properties?.load !== 'function') {
    return undefined;
  }
  return properties;
};
