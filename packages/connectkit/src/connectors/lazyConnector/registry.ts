import type { CreateConnectorFn } from 'wagmi';
import type { LazyConnectorContext } from './types';

type LazyConnectorInfo = {
  id: string;
  isHidden: (context: LazyConnectorContext) => boolean;
  loadsAtSetup: boolean;
  context: LazyConnectorContext;
};

const lazyConnectors = new WeakMap<CreateConnectorFn, LazyConnectorInfo>();

export const registerLazyConnector = (
  connector: CreateConnectorFn,
  info: Omit<LazyConnectorInfo, 'context'>
) => {
  lazyConnectors.set(connector, { ...info, context: {} });
};

/** The id of a ConnectKit lazy connector function, before wagmi sets it up. */
export const getLazyConnectorId = (connector: CreateConnectorFn) =>
  lazyConnectors.get(connector)?.id;

export const getLazyConnectorContext = (connector: CreateConnectorFn) =>
  lazyConnectors.get(connector)?.context ?? {};

export const isHiddenLazyConnector = (connector: CreateConnectorFn) => {
  const info = lazyConnectors.get(connector);
  if (!info) {
    return false;
  }
  return info.isHidden(info.context);
};

export const loadsAtSetup = (connector: CreateConnectorFn) =>
  lazyConnectors.get(connector)?.loadsAtSetup ?? false;

/** Gives a ConnectKit lazy connector the app details it falls back to. Does nothing for other connectors. */
export const setLazyConnectorContext = (
  connector: CreateConnectorFn,
  context: LazyConnectorContext
) => {
  const info = lazyConnectors.get(connector);
  if (!info) {
    return;
  }
  info.context = context;
};
