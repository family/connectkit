import {
  type CreateConnectorFn,
  createConnector,
  SwitchChainNotSupportedError,
  version as wagmiVersion,
} from 'wagmi';

type ConnectorParameters = Parameters<CreateConnectorFn>[0];
type RealConnector = ReturnType<CreateConnectorFn> & {
  emitter: ConnectorParameters['emitter'];
  uid: string;
};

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

type LazyConnectorParameters = {
  id: string;
  name: string;
  type: string;
  rdns?: string | readonly string[];
  load: () => Promise<CreateConnectorFn>;
  loadOnModalOpen?: boolean;
  /** Loads at setup even without a stored connection, e.g. Safe inside its iframe. */
  loadAtSetup?: boolean;
  hidden?: boolean;
  /** False when the real connector can't switch chains (Safe), so wagmi reports it as unsupported. */
  switchChain?: boolean;
  /** The optional SDK the real connector imports, named in the error when it fails to load. */
  sdk?: string;
  createQrModalConnector?: () => CreateConnectorFn;
};

export class LazyConnectorLoadError extends Error {
  override name = 'LazyConnectorLoadError';
  constructor(message: string, readonly cause: unknown) {
    super(message);
  }
}

const lazyConnectorIds = new WeakMap<CreateConnectorFn, string>();

/** The id of a ConnectKit lazy connector function, before wagmi sets it up. */
export const getLazyConnectorId = (connector: CreateConnectorFn) =>
  lazyConnectorIds.get(connector);

// @wagmi/core versions the store by its major, or the number of a 0.0.0-canary-<n> release, and drops connections stored under another.
// wagmi pins @wagmi/core and releases with the same major and canary number; @wagmi/core itself isn't a dependency ConnectKit can import.
const canaryPrefix = '0.0.0-canary-';
const storeVersion = wagmiVersion.startsWith(canaryPrefix)
  ? Number.parseInt(wagmiVersion.slice(canaryPrefix.length), 10)
  : Number.parseInt(wagmiVersion, 10);

// wagmi persists its connections under `store` through the config's storage. `recentConnectorId` isn't used: wagmi keeps it after a disconnect
const hasStoredConnection = async (
  storage: ConnectorParameters['storage'],
  connectorId: string
) => {
  if (!storage) {
    return false;
  }
  try {
    const getItem = storage.getItem as (key: string) => Promise<unknown>;
    const store = (await getItem('store')) as any;
    if (store?.version !== storeVersion) {
      return false;
    }
    const connections = store?.state?.connections;
    const entries: [string, any][] =
      connections instanceof Map
        ? Array.from(connections.entries())
        : connections?.value ?? [];
    return entries.some(([, value]) => value?.connector?.id === connectorId);
  } catch {
    return false;
  }
};

/**
 * A connector whose implementation loads only once something needs it: a
 * connect call, `load()`, a stored connection to reconnect, or ConnectKit's
 * modal opening when `loadOnModalOpen` is set. Until then it reports no
 * provider, so wagmi's reconnect skips it without loading its SDK.
 *
 * The real connector shares this connector's emitter and uid, so the events
 * it emits reach wagmi as this connector's own.
 */
export const lazyConnector = ({
  id,
  name,
  type,
  rdns,
  load,
  loadOnModalOpen = false,
  loadAtSetup = false,
  hidden = false,
  switchChain: canSwitchChain = true,
  sdk,
  createQrModalConnector,
}: LazyConnectorParameters) => {
  const connectorFn = createConnector<
    unknown,
    { connectkit: LazyConnectorProperties }
  >((config) => {
    // Created and set up once, so a retry doesn't stack another SDK instance's listeners
    let instance: Promise<RealConnector> | undefined;
    // The instance once its provider has loaded
    let real: Promise<RealConnector> | undefined;
    let requested = false;
    let retriedAuthorization = false;
    let settled: Promise<void> = Promise.resolve();

    const createInstance = () => {
      instance ??= load()
        .then(async (createReal) => {
          const connector = Object.assign(createReal(config), {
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

    const activate = () => {
      requested = true;
      real ??= createInstance()
        .then(async (connector) => {
          // Coinbase loads its SDK in getProvider, and on Safari its popup has to open straight from the click
          await connector.getProvider();
          return connector;
        })
        .catch((error: unknown) => {
          real = undefined;
          const reason = error instanceof Error ? ` (${error.message})` : '';
          const hint = sdk
            ? ` If ${sdk} isn't installed, install it to use ${name}.`
            : '';
          throw new LazyConnectorLoadError(
            `${name} couldn't load${reason}.${hint}`,
            error
          );
        });
      return real;
    };

    return {
      id,
      name,
      type,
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
        createQrModalConnector,
      },
      async setup() {
        settled = (async () => {
          if (loadAtSetup || (await hasStoredConnection(config.storage, id))) {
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
        return (await activate()).connect<withCapabilities>(parameters);
      },
      async disconnect() {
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
        if (real) {
          return (await real).isAuthorized();
        }
        // A requested load that failed (Safe's 10 ms getInfo timeout during page load) gets one more try
        if (!requested || retriedAuthorization) {
          return false;
        }
        retriedAuthorization = true;
        try {
          return await (await activate()).isAuthorized();
        } catch {
          return false;
        }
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
