import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CreateConnectorFn } from 'wagmi';
import { connect } from 'wagmi/actions';

const wagmiWalletConnect = vi.hoisted(() => vi.fn());
const wagmiCoinbaseWallet = vi.hoisted(() => vi.fn());
vi.mock('wagmi/connectors/walletConnect', () => ({
  walletConnect: Object.assign(wagmiWalletConnect, { type: 'walletConnect' }),
}));
vi.mock('wagmi/connectors/coinbaseWallet', () => ({
  coinbaseWallet: Object.assign(wagmiCoinbaseWallet, {
    type: 'coinbaseWallet',
  }),
}));

import { getLazyConnectorProperties } from '../src/connectors/lazyConnector';
import { walletConnect } from '../src/connectors/walletConnect';
import { coinbaseWallet } from '../src/connectors/coinbaseWallet';
import { safe } from '../src/connectors/safe';
import getDefaultConfig from '../src/defaultConfig';
import getDefaultConnectors from '../src/defaultConnectors';
import { stubWindow } from './fakeWindow';
import { lazyMock, mockWallet, setUp, settle } from './lazyWallets';

// ConnectKit 1.x's ids and order
const aave = 'aaveAccountProvider';
const metaMask = 'metaMask';
const coinbase = 'coinbaseWalletSDK';
const wc = 'walletConnect';

const load = async (connectors: CreateConnectorFn[]) => {
  const config = setUp(connectors, null);
  await getLazyConnectorProperties(config.connectors[0])!.load();
};

const ids = (parameters: { connectors?: readonly CreateConnectorFn[] }) =>
  setUp([...(parameters.connectors ?? [])], null).connectors.map(
    (connector) => connector.id
  );

const loadDefaultConfig = async () => {
  vi.resetModules();
  const module = await import('../src/defaultConfig');
  const connectors = await import('../src/connectors/walletConnect');
  const aaveModule = await import('../src/connectors/aaveAccount');
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  return {
    getDefaultConfig: module.default,
    walletConnect: connectors.walletConnect,
    aaveAccount: aaveModule.aaveAccount,
    warn,
  };
};

beforeEach(() => {
  stubWindow();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  wagmiWalletConnect.mockReset();
  wagmiCoinbaseWallet.mockReset();
});

describe('app details from getDefaultConfig', () => {
  beforeEach(() => {
    wagmiWalletConnect.mockImplementation(() => mockWallet(false));
    wagmiCoinbaseWallet.mockImplementation(() => mockWallet(false));
  });

  it("uses the wallet's own options over getDefaultConfig's", async () => {
    const parameters = getDefaultConfig({
      appName: 'App',
      appIcon: 'https://my.app/icon.png',
      walletConnectProjectId: 'from-config',
      coinbaseWalletPreference: { options: 'smartWalletOnly' },
      connectors: [
        walletConnect({ projectId: 'own' }),
        coinbaseWallet({ appName: 'Own name' }),
      ],
    });
    const [wc, cb] = parameters.connectors!;
    await load([wc]);
    await load([cb]);

    expect(wagmiWalletConnect).toHaveBeenCalledWith(
      expect.objectContaining({ projectId: 'own', metadata: undefined })
    );
    expect(wagmiCoinbaseWallet).toHaveBeenCalledWith(
      expect.objectContaining({
        appName: 'Own name',
        appLogoUrl: 'https://my.app/icon.png',
        preference: { options: 'smartWalletOnly' },
      })
    );
  });

  it("takes Coinbase Wallet's preference as just its options, as 1.x did", async () => {
    const parameters = getDefaultConfig({
      appName: 'App',
      walletConnectProjectId: '',
      coinbaseWalletPreference: 'eoaOnly',
      connectors: [coinbaseWallet()],
    });
    await load(parameters.connectors as CreateConnectorFn[]);
    expect(wagmiCoinbaseWallet).toHaveBeenCalledWith(
      expect.objectContaining({ preference: { options: 'eoaOnly' } })
    );
  });

  it('fills WalletConnect metadata only when all four app details are set', async () => {
    const parameters = getDefaultConfig({
      appName: 'App',
      appIcon: 'https://my.app/icon.png',
      appDescription: 'An app',
      appUrl: 'https://my.app',
      walletConnectProjectId: 'from-config',
      connectors: [walletConnect()],
    });
    await load(parameters.connectors as CreateConnectorFn[]);
    expect(wagmiWalletConnect).toHaveBeenCalledWith(
      expect.objectContaining({
        projectId: 'from-config',
        metadata: {
          name: 'App',
          description: 'An app',
          url: 'https://my.app',
          icons: ['https://my.app/icon.png'],
        },
      })
    );
  });

  it('works without getDefaultConfig when the options are passed', async () => {
    await load([walletConnect({ projectId: 'own' })]);
    expect(wagmiWalletConnect).toHaveBeenCalledWith(
      expect.objectContaining({ projectId: 'own' })
    );
  });

  it('fails clearly without getDefaultConfig when an option is missing', () => {
    expect(() => setUp([coinbaseWallet()], null)).toThrow(
      'coinbaseWallet() needs an appName'
    );
  });
});

describe('walletConnect() without a project id', () => {
  it('leaves itself out of getDefaultConfig', async () => {
    const { getDefaultConfig, walletConnect, aaveAccount } =
      await loadDefaultConfig();
    const own = aaveAccount();
    const parameters = getDefaultConfig({
      appName: 'App',
      connectors: [own, walletConnect()],
    });
    expect(parameters.connectors).toEqual([own]);
  });

  it('warns once in development', async () => {
    const { getDefaultConfig, walletConnect, warn } = await loadDefaultConfig();
    getDefaultConfig({ appName: 'App', connectors: [walletConnect()] });
    getDefaultConfig({ appName: 'App', connectors: [walletConnect()] });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain('no project id');
  });

  it('stays silent in production', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    const { getDefaultConfig, walletConnect, warn } = await loadDefaultConfig();
    getDefaultConfig({
      appName: 'App',
      walletConnectProjectId: '',
      connectors: [walletConnect()],
    });
    expect(warn).not.toHaveBeenCalled();
  });

  it('stays in a plain wagmi config as a hidden wallet that names the missing project id', async () => {
    const config = setUp([walletConnect()], null);
    const [connector] = config.connectors;
    expect(getLazyConnectorProperties(connector)?.hidden).toBe(true);
    await expect(connect(config, { connector })).rejects.toThrow(
      "WalletConnect can't connect: no project id was given"
    );
    expect(wagmiWalletConnect).not.toHaveBeenCalled();
  });

  it('works as before with a project id from either place', async () => {
    wagmiWalletConnect.mockImplementation(() => mockWallet(false));
    const fromConfig = getDefaultConfig({
      appName: 'App',
      walletConnectProjectId: 'from-config',
      connectors: [walletConnect()],
    }).connectors!;
    const own = getDefaultConfig({
      appName: 'App',
      connectors: [walletConnect({ projectId: 'own' })],
    }).connectors!;
    for (const connectors of [fromConfig, own]) {
      expect(connectors).toHaveLength(1);
      const config = setUp([...connectors], null);
      expect(getLazyConnectorProperties(config.connectors[0])?.hidden).toBe(
        false
      );
      await getLazyConnectorProperties(config.connectors[0])!.load();
    }
    expect(wagmiWalletConnect).toHaveBeenCalledWith(
      expect.objectContaining({ projectId: 'from-config' })
    );
    expect(wagmiWalletConnect).toHaveBeenCalledWith(
      expect.objectContaining({ projectId: 'own' })
    );
  });
});

describe('default connectors', () => {
  it('lists the 1.x wallets with a WalletConnect project id', () => {
    expect(
      ids(getDefaultConfig({ appName: 'App', walletConnectProjectId: 'id' }))
    ).toEqual([aave, metaMask, coinbase, wc]);
  });

  it('leaves WalletConnect out without a project id, as 1.x did', () => {
    expect(
      ids(getDefaultConfig({ appName: 'App', walletConnectProjectId: '' }))
    ).toEqual([aave, metaMask, coinbase]);
  });

  it('treats connectors: undefined as the default wallets', () => {
    const list: CreateConnectorFn[] | undefined = undefined;
    const parameters = getDefaultConfig({
      appName: 'App',
      connectors: list,
    });
    expect(ids(parameters)).toEqual([aave, metaMask, coinbase]);
  });

  it('leaves Aave Account out with enableAaveAccount: false', () => {
    expect(
      ids(
        getDefaultConfig({
          appName: 'App',
          walletConnectProjectId: 'id',
          enableAaveAccount: false,
        })
      )
    ).toEqual([metaMask, coinbase, wc]);
  });

  it('adds Safe after Aave Account in an iframe that is not Safe{Wallet}', () => {
    stubWindow('https://other.app');
    expect(
      ids(getDefaultConfig({ appName: 'App', walletConnectProjectId: 'id' }))
    ).toEqual([aave, 'safe', metaMask, coinbase, wc]);
  });

  it('puts Safe first inside Safe{Wallet}, where it connects on its own', () => {
    stubWindow('https://app.safe.global');
    expect(
      ids(getDefaultConfig({ appName: 'App', walletConnectProjectId: 'id' }))
    ).toEqual(['safe', aave, metaMask, coinbase, wc]);
  });

  it('leaves out a hidden wallet, as safe() is outside an iframe', () => {
    const parameters = getDefaultConfig({
      appName: 'App',
      walletConnectProjectId: '',
      connectors: [safe()],
    });
    expect(parameters.connectors).toEqual([]);
  });

  it('keeps the 1.x getDefaultConnectors signature and result', () => {
    const app = { name: 'App' };
    expect(
      ids({
        connectors: getDefaultConnectors({
          app,
          walletConnectProjectId: 'id',
          enableAaveAccount: true,
        }),
      })
    ).toEqual([aave, metaMask, coinbase, wc]);
    expect(ids({ connectors: getDefaultConnectors({ app }) })).toEqual([
      metaMask,
      coinbase,
    ]);
  });

  it('hands getDefaultConnectors app details to the wallets', async () => {
    wagmiWalletConnect.mockImplementation(() => mockWallet(false));
    wagmiCoinbaseWallet.mockImplementation(() => mockWallet(false));
    const config = setUp(
      getDefaultConnectors({
        app: { name: 'App', icon: 'https://my.app/icon.png' },
        walletConnectProjectId: 'id',
        coinbaseWalletPreference: { options: 'all' },
      }),
      null
    );
    for (const connector of config.connectors) {
      await getLazyConnectorProperties(connector)?.load();
    }
    expect(wagmiWalletConnect).toHaveBeenCalledWith(
      expect.objectContaining({ projectId: 'id' })
    );
    expect(wagmiCoinbaseWallet).toHaveBeenCalledWith(
      expect.objectContaining({
        appName: 'App',
        appLogoUrl: 'https://my.app/icon.png',
        preference: { options: 'all' },
      })
    );
  });

  it('loads Aave Account and Coinbase Wallet when the modal opens', () => {
    const config = setUp(
      [
        ...(getDefaultConfig({ appName: 'App', walletConnectProjectId: 'id' })
          .connectors ?? []),
      ],
      null
    );
    const loadsOnModalOpen = config.connectors
      .filter(
        (connector) => getLazyConnectorProperties(connector)?.loadOnModalOpen
      )
      .map((connector) => connector.id);
    expect(loadsOnModalOpen).toEqual([aave, coinbase]);
  });

  it('loads no wallet at setup', async () => {
    const config = setUp(
      [
        ...(getDefaultConfig({ appName: 'App', walletConnectProjectId: 'id' })
          .connectors ?? []),
      ],
      null
    );
    await settle(config);
    expect(wagmiWalletConnect).not.toHaveBeenCalled();
    expect(wagmiCoinbaseWallet).not.toHaveBeenCalled();
  });

  it('keeps its own list as given when walletConnectProjectId and coinbaseWalletPreference are passed', () => {
    const own = lazyMock().connector;
    const parameters = getDefaultConfig({
      appName: 'App',
      walletConnectProjectId: 'id',
      coinbaseWalletPreference: { options: 'all' },
      connectors: [own],
    });
    expect(parameters.connectors).toEqual([own]);
  });

  it('stays silent with an empty connectors list, used only to set the app name and icon', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    for (const env of ['development', 'production']) {
      vi.stubEnv('NODE_ENV', env);
      const parameters = getDefaultConfig({
        appName: 'App',
        appIcon: 'https://my.app/icon.png',
        walletConnectProjectId: '',
        connectors: [],
      });
      expect(parameters.connectors).toEqual([]);
    }
    expect(error).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
  });
});
