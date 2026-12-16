import type { CreateConnectorFn } from 'wagmi';
import { getLazyConnectorId } from './connectors/lazyConnector';
import { isInSafeFrame } from './connectors/safeFrame';

const migrationGuide =
  'See https://github.com/family/connectkit/blob/main/packages/connectkit/MIGRATION.md';

const reported = new Set<string>();
const reportOnce = (message: string) => {
  if (reported.has(message)) {
    return;
  }
  reported.add(message);
  console.error(message);
};

const noop = () => {};
const probeEmitter = {
  uid: '',
  on: noop,
  once: noop,
  off: noop,
  emit: noop,
  listenerCount: () => 0,
};

/**
 * The id and type of each connector. A plain connector function shows them
 * only once called; wagmi's own connectors just build an object when called.
 */
const identify = (
  connectors: readonly CreateConnectorFn[],
  chains: readonly unknown[]
) =>
  connectors.flatMap((connector) => {
    const lazyId = getLazyConnectorId(connector);
    if (lazyId) {
      return [{ id: lazyId, type: lazyId }];
    }
    try {
      const { id, type } = connector({
        chains,
        emitter: probeEmitter,
        storage: null,
      } as unknown as Parameters<CreateConnectorFn>[0]);
      return [{ id, type }];
    } catch {
      return [];
    }
  });

/**
 * Fails loudly when an option meant for a wallet has no wallet to reach: it
 * throws in development, and logs once in production. Also logs when the app
 * runs inside Safe{Wallet} without a Safe connector.
 */
export const checkConnectors = ({
  connectors,
  chains,
  walletConnectProjectId,
  coinbaseWalletPreference,
}: {
  connectors: readonly CreateConnectorFn[];
  chains: readonly unknown[];
  walletConnectProjectId?: string;
  coinbaseWalletPreference?: unknown;
}) => {
  const identities = identify(connectors, chains);
  const has = (id: string, type: string) =>
    identities.some((identity) => identity.id === id || identity.type === type);

  const missing: string[] = [];
  if (walletConnectProjectId && !has('walletConnect', 'walletConnect')) {
    missing.push(
      `[ConnectKit] walletConnectProjectId is set, but no WalletConnect connector is in connectors. Add walletConnect() from 'connectkit/connectors/walletConnect' to connectors, and install @walletconnect/ethereum-provider. ${migrationGuide}`
    );
  }
  if (coinbaseWalletPreference && !has('coinbaseWalletSDK', 'coinbaseWallet')) {
    missing.push(
      `[ConnectKit] coinbaseWalletPreference is set, but no Coinbase Wallet connector is in connectors. Add coinbaseWallet() from 'connectkit/connectors/coinbaseWallet' to connectors, and install @coinbase/wallet-sdk. ${migrationGuide}`
    );
  }
  if (missing.length) {
    if (process.env.NODE_ENV !== 'production') {
      throw new Error(missing.join('\n'));
    }
    missing.forEach(reportOnce);
  }

  if (isInSafeFrame() && !has('safe', 'safe')) {
    reportOnce(
      `[ConnectKit] This app is open inside Safe{Wallet}, but no Safe connector is in connectors. Add safe() from 'connectkit/connectors/safe' to connectors, and install @safe-global/safe-apps-sdk and @safe-global/safe-apps-provider. ${migrationGuide}`
    );
  }
};
