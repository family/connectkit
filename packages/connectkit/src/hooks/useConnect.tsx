/**
 * This is a wrapper around wagmi's useConnect hook that adds some
 * additional functionality.
 */

import {
  type UseConnectParameters,
  useConnect as wagmiUseConnect,
  useConnectors as wagmiUseConnectors,
  CreateConnectorFn,
  Connector,
} from 'wagmi';
import { useContext } from '../components/ConnectKit';
import { useLastConnector } from './useLastConnector';

export function useConnect({ ...props }: UseConnectParameters = {}) {
  const context = useContext();

  const connection = wagmiUseConnect({
    ...props,
    mutation: {
      ...props.mutation,
      onError(err) {
        if (err.message) {
          if (err.message !== 'User rejected request') {
            context.log(err.message, err);
          }
        } else {
          context.log(`Could not connect.`, err);
        }
      },
    },
  });
  const { mutate, mutateAsync } = connection;
  const connectors = wagmiUseConnectors({ config: props.config });

  return {
    ...connection,
    connect: ({
      connector,
      chainId,
      mutation,
    }: {
      connector: CreateConnectorFn | Connector;
      chainId?: number;
      mutation?: UseConnectParameters['mutation'];
    }) => {
      return mutate(
        {
          connector,
          chainId: chainId ?? context.options?.initialChainId,
        },
        mutation
      );
    },
    connectAsync: async ({
      connector,
      chainId,
      mutation,
    }: {
      connector: CreateConnectorFn | Connector;
      chainId?: number;
      mutation?: UseConnectParameters['mutation'];
    }) => {
      return mutateAsync(
        {
          connector,
          chainId: chainId ?? context.options?.initialChainId,
        },
        mutation
      );
    },
    connectors,
  };
}
