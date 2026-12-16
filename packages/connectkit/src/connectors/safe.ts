import { safe as wagmiSafe, type SafeParameters } from 'wagmi/connectors/safe';
import { lazyConnector } from './lazyConnector';

export type { SafeParameters };

const defaultAllowedDomains = [
  /^https:\/\/app\.safe\.global$/,
  /^https:\/\/(app\.)?gnosis-safe\.io$/,
];

const getParentOrigin = () => {
  // Browsers report a masked origin as "null"
  const ancestor = window.location.ancestorOrigins?.[0];
  if (ancestor && ancestor !== 'null') {
    return ancestor;
  }
  try {
    const origin = new URL(document.referrer).origin;
    return origin === 'null' ? undefined : origin;
  } catch {
    return undefined;
  }
};

/**
 * Safe, for apps opened inside Safe{Wallet}. Needs
 * `@safe-global/safe-apps-sdk` and `@safe-global/safe-apps-provider`.
 *
 * In an iframe it loads at setup, so the Safe account connects on its own,
 * when the parent matches `allowedDomains` or can't be told apart from Safe:
 * its origin is unreadable (Firefox with no referrer) or the app's own (after a
 * navigation inside the iframe). In any other iframe it loads when picked.
 * Outside an iframe it stays unloaded and out of ConnectKit's wallet list.
 */
export const safe = (parameters?: SafeParameters) => {
  const allowedDomains = parameters?.allowedDomains ?? defaultAllowedDomains;
  const inIframe = typeof window !== 'undefined' && window.parent !== window;
  const parentOrigin = inIframe ? getParentOrigin() : undefined;
  const mayBeSafe =
    inIframe &&
    (!parentOrigin ||
      parentOrigin === window.location.origin ||
      allowedDomains.some((domain) => domain.test(parentOrigin)));

  return lazyConnector({
    id: 'safe',
    name: 'Safe',
    type: wagmiSafe.type,
    loadAtSetup: mayBeSafe,
    hidden: !inIframe,
    switchChain: false,
    sdk: '@safe-global/safe-apps-sdk or @safe-global/safe-apps-provider',
    load: async () => wagmiSafe({ ...parameters, allowedDomains }),
  });
};
