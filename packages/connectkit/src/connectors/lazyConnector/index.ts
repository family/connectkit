import {
  type CreateConnectorFn,
  createConnector,
  SwitchChainNotSupportedError,
} from 'wagmi';
import { LazyConnectorLoadError } from './errors';
import {
  getLazyConnectorContext,
  isHiddenLazyConnector,
  registerLazyConnector,
} from './registry';
import type {
  LazyConnectorParameters,
  LazyConnectorProperties,
  RealConnector,
} from './types';
import { reportUnresolvedSdk } from './unresolvedSdk';

export { LazyConnectorLoadError } from './errors';
export {
  getLazyConnectorId,
  isHiddenLazyConnector,
  loadsAtSetup,
  setLazyConnectorContext,
} from './registry';
export type {
  CoinbaseWalletPreferenceOption,
  LazyConnectorContext,
  LazyConnectorProperties,
} from './types';

type Storage = Parameters<CreateConnectorFn>[0]['storage'];

// wagmi keeps `recentConnectorId` after a disconnect, so the wallet used last loads on every visit until another one connects
const wasUsedLast = async (storage: Storage, id: string) => {
  if (!storage) {
    return false;
  }
  try {
    return (await storage.getItem('recentConnectorId')) === id;
  } catch {
    return false;
  }
};

/**
 * A connector whose implementation loads only once something needs it: a
 * connect call, `load()`, a page load when it was the wallet used last, or
 * ConnectKit's modal opening when `loadOnModalOpen` is set. Until then it
 * reports no provider, so wagmi's reconnect skips it without loading its SDK.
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
  hiddenReason,
  switchChain: canSwitchChain = true,
  createQrModalConnector,
}: LazyConnectorParameters) => {
  const getContext = () => getLazyConnectorContext(connectorFn);

  const connectorFn = createConnector<
    unknown,
    { connectkit: LazyConnectorProperties }
  >((config) => {
    validate?.(getContext());
    const isHidden = isHiddenLazyConnector(connectorFn);

    // Kept across retries once set up, so a retry doesn't stack another SDK instance's listeners
    let instance: Promise<RealConnector> | undefined;
    // The instance once its provider has loaded
    let real: Promise<RealConnector> | undefined;
    let requested = false;
    let settled: Promise<void> = Promise.resolve();

    const createInstance = () => {
      instance ??= load(getContext())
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
          reportUnresolvedSdk(name, error);
          const reason = error instanceof Error ? ` (${error.message})` : '';
          throw new LazyConnectorLoadError(
            `${name} failed to load${reason}. Loading it again can work.`,
            error
          );
        });
      return real;
    };

    return {
      id,
      name,
      type,
      icon,
      rdns,
      connectkit: {
        load: async () => {
          if (isHidden) {
            return;
          }
          await activate();
        },
        loadOnModalOpen,
        hidden: isHidden,
        createQrModalConnector:
          createQrModalConnector &&
          (() => createQrModalConnector(getContext())),
      },
      async setup() {
        settled = (async () => {
          if (isHidden || typeof window === 'undefined') {
            return;
          }
          if (loadAtSetup || (await wasUsedLast(config.storage, id))) {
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
        if (isHidden) {
          throw new Error(
            `[ConnectKit] ${name} can't connect: ${hiddenReason}.`
          );
        }
        const connector = await activate();
        return connector.connect<withCapabilities>(parameters);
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
        if (!real) {
          return false;
        }
        return (await real).isAuthorized();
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
  const isHidden =
    typeof hidden === 'function' ? hidden : () => Boolean(hidden);
  registerLazyConnector(connectorFn, {
    id,
    isHidden,
    loadsAtSetup: Boolean(loadAtSetup),
  });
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
