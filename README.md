<a href="https://docs.family.co/connectkit">
  <img width="1080" alt="connectkit" src="https://github.com/family/connectkit/assets/1930210/87c2e868-3228-44b8-82c3-a38adf6d1bbf">
</a>

# ConnectKit

ConnectKit is a powerful [React](https://reactjs.org/) component library for connecting a wallet to your dApp. It supports the most popular connectors and chains out of the box and provides a beautiful, seamless experience.

## Features

- 💡 TypeScript Ready — Get types straight out of the box.
- 🌱 Ecosystem Standards — Uses top libraries such as [wagmi](https://github.com/wagmi-dev/wagmi).
- 🖥️ Simple UX — Give users a simple, attractive experience.
- 🎨 Beautiful Themes — Predesigned themes or full customization.

and much more...

## Quick Start

Install ConnectKit with its peers, [wagmi](https://wagmi.sh/) 3.7 or later, [viem](https://viem.sh) and [TanStack Query](https://tanstack.com/query):

```sh
npm install connectkit wagmi viem @tanstack/react-query
```

Without a `connectors` list, ConnectKit offers Aave Account and MetaMask, which need no extra SDK:

```tsx
import { WagmiProvider, createConfig } from 'wagmi';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  ConnectKitButton,
  ConnectKitProvider,
  getDefaultConfig,
} from 'connectkit';

const config = createConfig(getDefaultConfig({ appName: 'My App' }));
const queryClient = new QueryClient();

export const App = () => (
  <WagmiProvider config={config}>
    <QueryClientProvider client={queryClient}>
      <ConnectKitProvider>
        <ConnectKitButton />
      </ConnectKitProvider>
    </QueryClientProvider>
  </WagmiProvider>
);
```

### Adding wallets

Wallets that need an SDK have their own entry point. Install the SDK of each one you add:

```sh
npm install @coinbase/wallet-sdk @walletconnect/ethereum-provider
```

```tsx
import { getDefaultConfig } from 'connectkit/config';
import { aaveAccount } from 'connectkit/connectors/aaveAccount';
import { metaMask } from 'connectkit/connectors/metaMask';
import { coinbaseWallet } from 'connectkit/connectors/coinbaseWallet';
import { walletConnect } from 'connectkit/connectors/walletConnect';

const config = createConfig(
  getDefaultConfig({
    appName: 'My App',
    connectors: [
      aaveAccount(),
      metaMask(),
      coinbaseWallet({ appName: 'My App' }),
      walletConnect({ projectId: 'YOUR_PROJECT_ID' }), // https://cloud.reown.com
    ],
  })
);
```

These wallets don't load their SDK with the page: they load it once ConnectKit's modal needs it, or on reload when a stored connection needs it. Safe is added the same way, from `connectkit/connectors/safe` with `@safe-global/safe-apps-sdk` and `@safe-global/safe-apps-provider`.

Import config code from `connectkit/config` and `connectkit/connectors/*`: they don't pull in ConnectKit's UI, which the `connectkit` root does. Import `ConnectKitProvider` and the other components from `connectkit` where you render them.

Coming from ConnectKit 1.x? Read the [migration guide](https://github.com/family/connectkit/blob/main/packages/connectkit/MIGRATION.md).

For more, follow the documentation [here](https://docs.family.co/connectkit/getting-started).

## Documentation

You can find the full ConnectKit documentation in the docs [here](https://docs.family.co/connectkit).

## API Reference

You can find the full API Reference in the docs [here](https://docs.family.co/connectkit/api-reference).

## Examples

There are various runnable examples included in this repository in the [examples folder](https://github.com/family/connectkit/tree/main/examples):

- [Next.js Example (TypeScript)](https://github.com/family/connectkit/tree/main/examples/nextjs)
- [Vite Example (TypeScript)](https://github.com/family/connectkit/tree/main/examples/vite)

### Try in CodeSandbox

You can try out some ConnectKit examples directly in your browser through CodeSandbox:

- [Next.js (TypeScript)](https://codesandbox.io/s/qnvyqe?file=/README.md)
- [Vite Example (TypeScript)](https://codesandbox.io/s/4jtssh?file=/README.md)

### Running Examples Locally

Clone the ConnectKit project and install the necessary dependencies:

```sh
$ git clone git@github.com:family/connectkit.git
$ cd connectkit
$ yarn install
```

and start the code bundler:

```sh
$ yarn dev:connectkit
$ yarn dev:connectkit-next-siwe
```

and then simply select the example you'd like to run:

```sh
$ yarn dev:vite # Vite
$ yarn dev:nextjs # Next.js
$ yarn dev:nextjs-siwe # Next.js with SIWE
```

## Contribute

Before starting on anything, please have a read through our [Contribution Guidelines](https://github.com/family/connectkit/blob/main/CONTRIBUTING.md).

## Twitter

Follow [@aave](https://twitter.com/aave) on Twitter for the latest updates on ConnectKit.

## License

See [LICENSE](https://github.com/family/connectkit/blob/main/LICENSE) for more information.
