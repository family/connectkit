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
and any of them on reload when the wallet is still connected.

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
    appDescription: 'My App description',
    appUrl: 'https://my.app',
    walletConnectProjectId: 'YOUR_PROJECT_ID', // https://cloud.reown.com
    connectors: [
      aaveAccount(),
      safe(),
      metaMask(),
      coinbaseWallet(),
      walletConnect(),
    ],
  })
);
```

**Import config code from `connectkit/config` and `connectkit/connectors/*`.**
The `connectkit` root still exports `getDefaultConfig` and
`getDefaultConnectors`, as in 1.x. The package is marked free of side effects,
so a bundler keeps only what you import from the root, but the light entry
points make it plain that a config file doesn't need the UI. A wagmi config
usually sits in an app's first load, so keep it there and import
`ConnectKitProvider` and the rest of the UI from `connectkit` where you render
them.

`getDefaultConfig` passes its app details to ConnectKit's wallets, as in 1.x.
Options you pass to a wallet win over them:

| `getDefaultConfig` option | Used by |
| --- | --- |
| `appName`, `appIcon` | The ConnectKit modal, and `coinbaseWallet()` (`appName`, `appIcon`) |
| `appDescription`, `appUrl` | `walletConnect()`'s `metadata`, set when `appName`, `appIcon`, `appDescription` and `appUrl` are all given, as in 1.x |
| `walletConnectProjectId` | `walletConnect()`'s `projectId` |
| `coinbaseWalletPreference` | `coinbaseWallet()`'s `preference` |
| `enableAaveAccount`, `aaveAccountOptions` | Used only when `connectors` is left out. Otherwise list `aaveAccount(options)` or leave it out |

The options reach only the wallets in `connectors`, and a missing wallet fails
loudly instead of being dropped:

- `walletConnectProjectId` or `coinbaseWalletPreference` without that wallet
  in `connectors` (ConnectKit's or wagmi's) throws when `getDefaultConfig`
  runs in development, with the import to add. In production it logs the
  same message once with `console.error`. A 1.x config that passes
  `walletConnectProjectId` and no `connectors` hits this: add the wallets as
  above.
- `walletConnect()` with no project id, from itself or from
  `walletConnectProjectId`, throws when the wagmi config is created.
  `coinbaseWallet()` with no app name does the same.
- Inside Safe{Wallet} without `safe()` in `connectors`, ConnectKit logs an
  error with the import to add.
- In development, each listed wallet imports its SDK at startup, and one that
  isn't installed logs its install command. Picking that wallet in the modal
  shows the same hint instead of "Connection Failed". Production builds skip
  the check and stay lazy.

Used with wagmi's `createConfig` directly (without `getDefaultConfig`),
ConnectKit's wallets get no app details: pass them to the wallet, for example
`walletConnect({ projectId })` and `coinbaseWallet({ appName })`.

`getDefaultConnectors()` is still exported and returns the same two-wallet
default (`enableAaveAccount` and `aaveAccountOptions` apply). Its
`walletConnectProjectId` and `coinbaseWalletPreference` options fail as above,
since its list has neither wallet. `app` is ignored.

You can mix plain wagmi connectors into `connectors`, for example
`injected()` from `wagmi/connectors/injected` or a connector of your own. They
load as wagmi loads them, not lazily. wagmi 3 made its connectors' SDKs optional
peers, so install the SDK of any wagmi connector you list, for example
`@walletconnect/ethereum-provider` for wagmi's `walletConnect()`.

## 3. Changes to review

- **Stored sessions.** Wallets keep their 1.x connector ids
  (`aaveAccountProvider`, `metaMask`, `coinbaseWalletSDK`, `walletConnect`,
  `safe`). A lazy wallet loads on reload when wagmi's stored connections
  include it, or when ConnectKit's own record says it is still connected:
  ConnectKit writes that record through the wagmi config's `storage` when the
  wallet connects, and removes it when the user disconnects, when the wallet
  reports a disconnect, or when the loaded wallet reports the session ended.
  A wallet the user disconnected doesn't load its SDK, and one whose SDK
  failed to load (a network or chunk error) tries again on the next visit.
  wagmi 3 starts a new store version, which drops wagmi 2's stored
  connections. On the first visit after the upgrade, ConnectKit loads the
  wallet wagmi 2 used last (`recentConnectorId`) once, and wagmi's reconnect
  asks it whether its session is still authorized. Injected wallets such as MetaMask
  reconnect on their own, as before. With `storage: null` nothing is stored,
  so lazy wallets don't load on reload.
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
- **WalletConnect is optional.** Without a WalletConnect connector,
  ConnectKit shows no QR codes and no mobile wallet links: on desktop, a
  wallet that isn't installed (MetaMask without its extension) shows its
  install screen, and on mobile the wallet list drops wallets whose only
  route is a WalletConnect link, and has no "Other Wallets". Wallets installed
  in the browser (a wallet's in-app browser), Aave Account and Coinbase Wallet
  stay. In development, ConnectKit logs a warning once to say so. With a
  WalletConnect connector, nothing changes.
- **Safe.** Outside an iframe, `getDefaultConfig` leaves `safe()` out of the
  config, so it never loads its SDK or shows in your own wallet lists, as 1.x
  left the Safe connector out. Calling `connect()` on it with wagmi's
  `createConfig` throws. Inside an iframe it loads at setup and connects on its
  own when the parent matches `allowedDomains`, or when the parent's origin
  can't be read or equals the app's own; `getDefaultConfig` then moves it to
  the front of `connectors`, so wagmi's reconnect tries it first. You no longer
  need to list it first yourself. In other iframes it loads when picked. The
  default `allowedDomains` are now anchored
  (`/^https:\/\/app\.safe\.global$/`, `/^https:\/\/(app\.)?gnosis-safe\.io$/`)
  instead of 1.x's `/app.safe.global$/` and `/gnosis-safe.io$/`, which also
  matched look-alike hosts. Pass `allowedDomains` to `safe()` for other hosts.
- **Wallet icons.** ConnectKit's wallets have a static `icon`, so
  `useConnection().connector.icon` works in a custom account menu.
- **Loading a wallet early.** `getLazyConnectorProperties(connector)` from
  `connectkit/config` returns a lazy wallet's `load()` (or `undefined` for
  other connectors), for example to load wallets when the pointer reaches your
  connect button. It does nothing for a hidden wallet such as Safe outside an
  iframe.
- **Wallets that fail to load.** A lazy wallet whose SDK or provider fails to
  load rejects with `LazyConnectorLoadError` (exported from `connectkit/config`),
  which keeps the original error as `cause`. When the SDK isn't installed, the
  error names the install command and lists the packages in `missingSdk`. Other
  failures, such as a network or chunk error, say loading failed, and the next
  attempt loads the wallet again without a page reload. For WalletConnect that
  means a fresh connector, since its provider keeps a failed start.
- **Your own wagmi code.** wagmi 3 changes hooks and return types your app may
  use. See wagmi's
  [v2 to v3 migration guide](https://wagmi.sh/react/guides/migrate-from-v2-to-v3).
- **`@aave/account`.** ConnectKit depends on `@aave/account` `^0.2.3`, the
  first stable release that declares the `wagmi` 3 peer.
