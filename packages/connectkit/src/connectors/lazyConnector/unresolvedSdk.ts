const sdks = [
  '@coinbase/wallet-sdk',
  '@walletconnect/ethereum-provider',
  '@safe-global/safe-apps-sdk',
  '@safe-global/safe-apps-provider',
];

// Vite: Could not resolve "x"; webpack and Turbopack: Can't resolve 'x', Cannot find module 'x'; browsers: Failed to resolve module specifier "x"; Yarn PnP: tried to access x
const unresolvedPattern =
  /resolve|cannot find module|can't find module|not found|tried to access/i;

const migrationGuide =
  'https://github.com/family/connectkit/blob/main/packages/connectkit/MIGRATION.md#yarn-plugnplay';

/** The wallet SDK an error says couldn't be resolved, looking through its causes. */
export const getUnresolvedSdk = (error: unknown) => {
  let current = error as { message?: unknown; cause?: unknown } | undefined;
  for (let depth = 0; current && depth < 5; depth++) {
    const message = current.message;
    if (typeof message === 'string' && unresolvedPattern.test(message)) {
      const sdk = sdks.find((name) => message.includes(name));
      if (sdk) {
        return sdk;
      }
    }
    current = current.cause as typeof current;
  }
  return undefined;
};

let reported = false;

/** Logs once per page when a wallet SDK can't be resolved, which Yarn Plug'n'Play causes. */
export const reportUnresolvedSdk = (name: string, error: unknown) => {
  if (reported) {
    return;
  }
  const sdk = getUnresolvedSdk(error);
  if (!sdk) {
    return;
  }
  reported = true;
  console.error(
    `[ConnectKit] ${name} can't load: ${sdk} could not be resolved. This happens with Yarn Plug'n'Play, where @wagmi/connectors, which imports the wallet SDKs, can't see the copies ConnectKit installs. To fix it, see ${migrationGuide}`
  );
};
