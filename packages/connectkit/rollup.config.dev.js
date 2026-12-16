import peerDepsExternal from 'rollup-plugin-peer-deps-external';
import typescript from 'rollup-plugin-typescript2';
import createStyledComponentsTransformer from 'typescript-plugin-styled-components';

// Config and wallets are entry points of their own, so a config file doesn't import the UI and an app bundles only the SDKs it imports
const input = {
  index: './src/index.ts',
  config: './src/config.ts',
  'connectors/aaveAccount': './src/connectors/aaveAccount.ts',
  'connectors/metaMask': './src/connectors/metaMask.ts',
  'connectors/coinbaseWallet': './src/connectors/coinbaseWallet.ts',
  'connectors/walletConnect': './src/connectors/walletConnect.ts',
  'connectors/safe': './src/connectors/safe.ts',
};

const styledComponentsTransformer = createStyledComponentsTransformer({
  displayName: true,
});

export default [
  {
    input,
    external: ['react', 'react-dom', 'framer-motion', 'wagmi'],
    output: {
      dir: 'build',
      format: 'esm',
      sourcemap: false,
      entryFileNames: '[name].es.js',
      chunkFileNames: 'chunks/[name]-[hash].es.js',
    },
    plugins: [
      peerDepsExternal(),
      typescript({
        useTsconfigDeclarationDir: true,
        exclude: 'node_modules/**',
        transformers: [
          () => ({
            before: [styledComponentsTransformer],
          }),
        ],
      }),
    ],
  },
];
