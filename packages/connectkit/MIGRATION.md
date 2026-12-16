# Migrating from ConnectKit 1.x to 2.0

ConnectKit 2.0 runs on **wagmi 3**. Wallets are picked by import: each wallet
that needs an SDK has its own entry point, and the SDK is an optional peer
dependency you install yourself. An app installs and bundles only the wallets
it lists.

Those wallets also load lazily. Aave Account, Coinbase Wallet, WalletConnect
and Safe sit in your wagmi config as small stubs, and import their SDK only
when needed: Aave Account when the user picks it, Coinbase Wallet when the
modal opens (Safari opens its popup only straight from the click),
WalletConnect when the modal starts pairing, Safe at setup inside Safe{Wallet},
and any of them on reload when wagmi has a stored connection for it.

## 1. Update dependencies

```sh
npm install connectkit@2 wagmi@^3.7
```

- wagmi 3.7 or later: ConnectKit imports wagmi's per-connector entry points (`wagmi/connectors/<name>`), which wagmi added in 3.7.0.
- `viem` 2.x and `@tanstack/react-query` 5 or later, as in 1.x.
- React 18 or 19. ConnectKit no longer lists React 17 as a peer; wagmi 2 already required React 18.
- TypeScript 5.9.3 or later, if you use TypeScript (wagmi 3.7's minimum).

Then install the SDKs of the wallets you list (step 2):

| Wallet | Import from | Install |
| --- | --- | --- |
| `aaveAccount` | `connectkit/connectors/aaveAccount` | nothing (ships with ConnectKit) |
| `metaMask` | `connectkit/connectors/metaMask` | nothing |
| `coinbaseWallet` | `connectkit/connectors/coinbaseWallet` | `@coinbase/wallet-sdk` |
| `walletConnect` | `connectkit/connectors/walletConnect` | `@walletconnect/ethereum-provider` |
| `safe` | `connectkit/connectors/safe` | `@safe-global/safe-apps-sdk` and `@safe-global/safe-apps-provider` |

## 2. List your wallets

In 1.x, `getDefaultConfig` added MetaMask, Coinbase Wallet, WalletConnect (with
a `walletConnectProjectId`), Safe (inside an iframe) and Aave Account. In 2.0,
without `connectors` it adds only **Aave Account** and **MetaMask**, the two
that need no SDK.

To keep the 1.x set, list it:

```sh
npm install @coinbase/wallet-sdk @walletconnect/ethereum-provider \
  @safe-global/safe-apps-sdk @safe-global/safe-apps-provider
```

```tsx
import { createConfig } from 'wagmi';
import { getDefaultConfig } from 'connectkit/config';
import { aaveAccount } from 'connectkit/connectors/aaveAccount';
import { metaMask } from 'connectkit/connectors/metaMask';
import { coinbaseWallet } from 'connectkit/connectors/coinbaseWallet';
import { safe } from 'connectkit/connectors/safe';
import { walletConnect } from 'connectkit/connectors/walletConnect';

const config = createConfig(
  getDefaultConfig({
    appName: 'My App',
    appIcon: 'https://my.app/icon.png',
    connectors: [
      aaveAccount(),
      safe(), // listed only inside an iframe, as in 1.x
      metaMask(),
      coinbaseWallet({
        appName: 'My App',
        appIcon: 'https://my.app/icon.png',
      }),
      walletConnect({
        projectId: 'YOUR_PROJECT_ID', // https://cloud.reown.com
        metadata: {
          name: 'My App',
          description: 'My App description',
          url: 'https://my.app',
          icons: ['https://my.app/icon.png'],
        },
      }),
    ],
  })
);
```

**Import config code from `connectkit/config` and `connectkit/connectors/*`.**
The `connectkit` root still exports `getDefaultConfig` and
`getDefaultConnectors`, as in 1.x, but importing from it brings ConnectKit's
whole UI into the bundle of the file that does. A wagmi config
usually sits in an app's first load, so keep it on the light entry points and
import `ConnectKitProvider` and the rest of the UI from `connectkit` where you
render them.

Each wallet takes its own settings. `getDefaultConfig` no longer passes app
details down to wallets:

| 1.x `getDefaultConfig` option | 2.0 |
| --- | --- |
| `walletConnectProjectId` | `walletConnect({ projectId })`. Ignored; warns unless `connectors` lists ConnectKit's `walletConnect()` |
| `coinbaseWalletPreference` | `coinbaseWallet({ appName, preference })`. Ignored; warns unless `connectors` lists ConnectKit's `coinbaseWallet()` |
| `appName`, `appIcon` | Still used by the ConnectKit modal. Pass them to `coinbaseWallet()` too |
| `appDescription`, `appUrl` | Unused. Pass `metadata` to `walletConnect()` |
| `enableAaveAccount`, `aaveAccountOptions` | Used only when `connectors` is left out. Otherwise list `aaveAccount(options)` or leave it out |

`getDefaultConnectors()` is still exported and returns the same two-wallet
default (`enableAaveAccount` and `aaveAccountOptions` apply). Its other 1.x
options are ignored.

You can mix plain wagmi connectors into `connectors`, for example
`injected()` from `wagmi/connectors/injected` or a connector of your own. They
load as wagmi loads them, not lazily. wagmi 3 made its connectors' SDKs optional
peers, so install the SDK of any wagmi connector you list, for example
`@walletconnect/ethereum-provider` for wagmi's `walletConnect()`.

## 3. Changes to review

- **Stored sessions.** Wallets keep their 1.x connector ids
  (`aaveAccountProvider`, `metaMask`, `coinbaseWalletSDK`, `walletConnect`,
  `safe`). A lazy wallet loads on reload only when wagmi's stored connections
  include it, so a wallet the user disconnected doesn't load its SDK. wagmi 3
  starts a new store version, which drops wagmi 2's stored connections: after
  the upgrade, injected wallets such as MetaMask reconnect on their own, and
  users of Aave Account, Coinbase Wallet or WalletConnect connect once more.
- **Coinbase Wallet preference.** `preference` takes the object form only, for
  example `{ options: 'smartWalletOnly' }`.
- **"Use WalletConnect Modal".** `walletConnectCTA` still defaults to
  `'link'`, which shows only the copy button on the QR page. The modal button
  (`'modal'` or `'both'`) needs ConnectKit's `walletConnect()`, which can make
  the QR-modal variant of itself. With any other WalletConnect connector the
  button is hidden and the QR page shows its copy button even with `'modal'`.
  On mobile, the "More" item opens WalletConnect's modal with ConnectKit's
  `walletConnect()`. With another WalletConnect connector it opens the pairing
  link with the default `'link'`, and is hidden with `'modal'` or `'both'`.
- **Safe.** Outside an iframe, `safe()` stays out of the wallet list and never
  loads its SDK, as 1.x left the Safe connector out. Inside an iframe it loads
  at setup and connects on its own when the parent matches `allowedDomains`,
  or when the parent's origin can't be read or equals the app's own. In other
  iframes it loads when picked. The default `allowedDomains` are now anchored
  (`/^https:\/\/app\.safe\.global$/`, `/^https:\/\/(app\.)?gnosis-safe\.io$/`)
  instead of 1.x's `/app.safe.global$/` and `/gnosis-safe.io$/`, which also
  matched look-alike hosts. Pass `allowedDomains` to `safe()` for other hosts.
- **Loading a wallet early.** `getLazyConnectorProperties(connector)` from
  `connectkit/config` returns a lazy wallet's `load()` (or `undefined` for
  other connectors), for example to load wallets when the pointer reaches your
  connect button. It does nothing for a hidden wallet such as Safe outside an
  iframe.
- **Wallets that fail to load.** A lazy wallet whose SDK or provider fails to
  load rejects with `LazyConnectorLoadError` (exported from `connectkit/config`),
  which names the optional SDK and keeps the original error as `cause`.
- **Your own wagmi code.** wagmi 3 changes hooks and return types your app may
  use. See wagmi's
  [v2 to v3 migration guide](https://wagmi.sh/react/guides/migrate-from-v2-to-v3).
- **`@aave/account`.** ConnectKit depends on `@aave/account` 0.2.3-rc.1, the
  first release that declares the `wagmi` 3 peer. The range becomes `^0.2.3`
  once 0.2.3 is stable.
