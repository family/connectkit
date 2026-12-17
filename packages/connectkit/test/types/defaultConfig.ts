// getDefaultConfig's parameter shapes: the @ts-expect-error lines fail the check if they start compiling
import { createConfig, http, type CreateConnectorFn } from 'wagmi';
import { mainnet } from 'wagmi/chains';
import { injected } from 'wagmi/connectors';
import { getDefaultConfig } from '../../src';
import { aaveAccount } from '../../src/connectors/aaveAccount';
import { metaMask } from '../../src/connectors/metaMask';
import { safe } from '../../src/connectors/safe';
import { walletConnect } from '../../src/connectors/walletConnect';

export const customWithoutProjectId = createConfig(
  getDefaultConfig({
    appName: 'My App',
    chains: [mainnet],
    transports: { [mainnet.id]: http() },
    ssr: true,
    connectors: [aaveAccount(), metaMask()],
  })
);

export const customWithProjectId = createConfig(
  getDefaultConfig({
    appName: 'My App',
    walletConnectProjectId: process.env.WALLETCONNECT_PROJECT_ID,
    connectors: [aaveAccount(), safe(), metaMask(), walletConnect()],
  })
);

const dynamicList: CreateConnectorFn[] | undefined =
  process.env.ONLY_INJECTED === 'true' ? [injected()] : undefined;

export const dynamicConnectors = createConfig(
  getDefaultConfig({
    appName: 'My App',
    walletConnectProjectId: process.env.WALLETCONNECT_PROJECT_ID!,
    connectors: dynamicList,
  })
);

export const defaultsWithoutProjectId = getDefaultConfig(
  // @ts-expect-error the default wallets need walletConnectProjectId, as in 1.x
  { appName: 'My App' }
);

// @ts-expect-error list aaveAccount() in connectors instead
export const connectorsWithEnableAaveAccount = getDefaultConfig({
  appName: 'My App',
  connectors: [metaMask()],
  enableAaveAccount: false,
});

// @ts-expect-error list aaveAccount(options) in connectors instead
export const connectorsWithAaveAccountOptions = getDefaultConfig({
  appName: 'My App',
  connectors: [metaMask()],
  aaveAccountOptions: {},
});
