import type { Config } from 'wagmi';
import { http, createConfig } from 'wagmi';
import { mainnet } from 'wagmi/chains';
import { useChainIsSupported } from '../hooks/useChainIsSupported';

let ensFallbackConfig: Config | undefined;

// Created on first use without storage: a second config with wagmi's default storage would overwrite the app's stored connections
const getEnsFallbackConfig = () => {
  ensFallbackConfig ??= createConfig({
    chains: [mainnet],
    transports: {
      [mainnet.id]: http(),
    },
    storage: null,
  });
  return ensFallbackConfig;
};

export function useEnsFallbackConfig(): Config | undefined {
  const isMainnetSupported = useChainIsSupported(1);
  if (isMainnetSupported) {
    return undefined;
  }
  return getEnsFallbackConfig();
}
