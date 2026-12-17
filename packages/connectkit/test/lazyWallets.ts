import { vi } from 'vitest';
import {
  type CreateConnectorFn,
  type Storage,
  createConfig,
  http,
  mock,
} from 'wagmi';
import { mainnet } from 'wagmi/chains';
import { lazyConnector } from '../src/connectors/lazyConnector';

export const account = '0xd2135CfB216b74109775236E36d4b433F1DF507B';

export const mockWallet = (connected: boolean) =>
  mock({
    accounts: [account],
    features: { defaultConnected: connected, reconnect: true },
  });

export const lazyMock = ({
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

const pendingSetups = new WeakMap<object, Promise<void>[]>();

const trackSetup =
  (
    connectorFn: CreateConnectorFn,
    pending: Promise<void>[]
  ): CreateConnectorFn =>
  (parameters) => {
    const connector = connectorFn(parameters);
    return {
      ...connector,
      setup() {
        const done = connector.setup?.() ?? Promise.resolve();
        pending.push(done);
        return done;
      },
    };
  };

export const setUp = (
  connectors: CreateConnectorFn[],
  storage: Storage | null
) => {
  const pending: Promise<void>[] = [];
  const config = createConfig({
    chains: [mainnet],
    connectors: connectors.map((connector) => trackSetup(connector, pending)),
    storage,
    transports: { [mainnet.id]: http() },
    multiInjectedProviderDiscovery: false,
  });
  pendingSetups.set(config, pending);
  return config;
};

// wagmi starts every connector's setup without awaiting it
export const settle = async (config: object) => {
  await Promise.all(pendingSetups.get(config) ?? []);
};
