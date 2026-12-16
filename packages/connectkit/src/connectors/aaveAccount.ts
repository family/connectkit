import type { EthereumProviderOptions as AaveAccountOptions } from '@aave/account';
import { lazyConnector } from './lazyConnector';

export type { AaveAccountOptions };

/**
 * Aave Account. `@aave/account` ships with ConnectKit and is imported only when
 * the wallet is picked or a stored connection needs it: creating its connector
 * starts loading the Aave Account iframe.
 */
export const aaveAccount = (options?: AaveAccountOptions) =>
  lazyConnector({
    id: 'aaveAccountProvider',
    name: 'Aave Account',
    type: 'injected',
    load: () =>
      import('@aave/account').then((m) => m.aaveAccountConnector(options)),
  });
