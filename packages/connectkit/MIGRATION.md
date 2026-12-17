# Migrating from ConnectKit 1.x to 2.0

ConnectKit 2.0 runs on **wagmi 3**. The default setup is the same as in 1.x.

## 1. Update dependencies

```sh
npm install connectkit@2 wagmi@^3.7
```

- React 18 or 19.
- TypeScript 5.9.3 or later, if you use TypeScript.

ConnectKit installs the Coinbase Wallet, WalletConnect and Safe SDKs, which wagmi 3 made optional.

## 2. Default setups change nothing

This config works as in 1.x, with the same wallets in the same order:

```tsx
const config = createConfig(
  getDefaultConfig({
    appName: 'My App',
    walletConnectProjectId: process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID!,
  })
);
```

For your own wagmi code, see wagmi's [v2 to v3 migration guide](https://wagmi.sh/react/guides/migrate-from-v2-to-v3).

## 3. What can need a change

Aave Account, Coinbase Wallet, WalletConnect and Safe now import their SDK only when used. Three things follow:

- **`getProvider()` on a wallet that hasn't loaded** resolves to `undefined`. To load one early, call `getLazyConnectorProperties(connector)?.load()` from `connectkit/config`.
- **`enableAaveAccount` and `aaveAccountOptions` with your own `connectors`** no longer compile; 1.x ignored them. List `aaveAccount(options)` in `connectors` instead.
- **"Use WalletConnect Modal"** (`walletConnectCTA: 'modal'` or `'both'`) needs ConnectKit's `walletConnect()`. With wagmi's, the button is hidden.

## 4. Offering fewer wallets

Pass `connectors` with the wallets you keep. For example, the defaults without Coinbase Wallet:

```tsx
import { getDefaultConfig } from 'connectkit';
import { aaveAccount } from 'connectkit/connectors/aaveAccount';
import { safe } from 'connectkit/connectors/safe';
import { metaMask } from 'connectkit/connectors/metaMask';
import { walletConnect } from 'connectkit/connectors/walletConnect';

const config = createConfig(
  getDefaultConfig({
    appName: 'My App',
    walletConnectProjectId: 'YOUR_PROJECT_ID',
    connectors: [aaveAccount(), safe(), metaMask(), walletConnect()],
  })
);
```

The wallets take `appName`, `appIcon`, `walletConnectProjectId` and `coinbaseWalletPreference` from `getDefaultConfig`. Plain wagmi connectors still work.

## Yarn Plug'n'Play

Only for Yarn's Plug'n'Play linker. Under it, `@wagmi/connectors` can't see the SDKs ConnectKit installs, so Coinbase Wallet, WalletConnect and Safe fail to load with `Could not resolve "@coinbase/wallet-sdk"` or similar.

Add this to the root `.yarnrc.yml`, then run `yarn install`:

```yaml
packageExtensions:
  # Needed by styled-components, which ConnectKit 1.x used too
  "styled-components@*":
    dependencies:
      react-is: "^19.0.0"
  # Needed by wagmi itself
  "wagmi@*":
    dependencies:
      "@tanstack/query-core": "^5.0.0"
  # Lets @wagmi/connectors load the wallet SDKs
  "@wagmi/connectors@*":
    dependencies:
      "@coinbase/wallet-sdk": "^4.3.6"
      "@safe-global/safe-apps-provider": "^0.18.6"
      "@safe-global/safe-apps-sdk": "^9.1.0"
      "@walletconnect/ethereum-provider": "^2.21.1"
```
