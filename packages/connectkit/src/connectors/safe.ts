import { safe as wagmiSafe, type SafeParameters } from 'wagmi/connectors/safe';
import { lazyConnector } from './lazyConnector';
import {
  defaultSafeAllowedDomains,
  isInIframe,
  mayBeInsideSafe,
} from './safeFrame';

export type { SafeParameters };

export type SafeLazyOptions = {
  /** Loads at setup even without a stored connection. */
  loadAtSetup: boolean;
  /** False when the real connector can't switch chains, so wagmi reports it as unsupported. */
  switchChain: boolean;
};

/**
 * Safe, for apps opened inside Safe{Wallet}. `@safe-global/safe-apps-sdk` and
 * `@safe-global/safe-apps-provider` ship with ConnectKit.
 *
 * In an iframe it loads at setup, so the Safe account connects on its own,
 * when the parent matches `allowedDomains` or can't be told apart from Safe:
 * its origin is unreadable (Firefox with no referrer) or the app's own (after a
 * navigation inside the iframe). In any other iframe it loads when picked.
 * Outside an iframe it stays unloaded and out of ConnectKit's wallet list, and
 * `getDefaultConfig` leaves it out of the config.
 */
export const safe = (parameters?: SafeParameters) => {
  const allowedDomains =
    parameters?.allowedDomains ?? defaultSafeAllowedDomains;

  return lazyConnector({
    id: 'safe',
    name: 'Safe',
    type: wagmiSafe.type,
    loadAtSetup: mayBeInsideSafe(allowedDomains),
    hidden: !isInIframe(),
    hiddenReason: 'it connects only inside Safe{Wallet}',
    switchChain: false,
    load: async () => wagmiSafe({ ...parameters, allowedDomains }),
  });
};
