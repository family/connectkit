import type { Config } from '@wagmi/core';
import { http, createConfig, useConfig } from 'wagmi';
import { mainnet } from 'wagmi/chains';
import { useChainIsSupported } from '../hooks/useChainIsSupported';

const ensFallbackConfig = createConfig({
  chains: [mainnet],
  transports: {
    [mainnet.id]: http(),
  },
});

// Always return a config so wagmi ENS hooks never switch between a passed
// config and a context lookup across renders. wagmi's useConfig only calls
// useContext when no config is passed, so returning undefined here when the
// chains change at runtime makes the hook order change and React throws.
export function useEnsFallbackConfig(): Config {
  const config = useConfig();
  return useChainIsSupported(1) ? config : ensFallbackConfig;
}
