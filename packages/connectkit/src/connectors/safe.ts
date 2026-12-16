import { safe as wagmiSafe, type SafeParameters } from 'wagmi/connectors/safe';
import { lazyConnector } from './lazyConnector';
import {
  defaultSafeAllowedDomains,
  getParentOrigin,
  isInIframe,
} from './safeFrame';

export type { SafeParameters };

const sdk = ['@safe-global/safe-apps-sdk', '@safe-global/safe-apps-provider'];

const icon = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="88" height="88" viewBox="0 0 88 88" fill="none"><rect width="88" height="88" fill="#12FF80"/><path d="M68.7186 44H62.6472C60.8339 44 59.3646 45.4686 59.3646 47.281V56.0888C59.3646 57.9012 57.8952 59.3697 56.0819 59.3697H31.9278C30.1145 59.3697 28.6452 60.8383 28.6452 62.6507V68.719C28.6452 70.5314 30.1145 72 31.9278 72H57.48C59.2933 72 60.7417 70.5314 60.7417 68.719V63.8504C60.7417 62.038 62.2111 60.7524 64.0244 60.7524H68.7174C70.5307 60.7524 72 59.2838 72 57.4714V47.2429C72 45.4305 70.5307 44 68.7174 44H68.7186Z" fill="#121312"/><path d="M28.6406 31.9308C28.6406 30.1162 30.1104 28.6458 31.9243 28.6458H56.0712C57.8851 28.6458 59.3548 27.1754 59.3548 25.3608V19.285C59.3548 17.4704 57.8851 16 56.0712 16H30.5245C28.7107 16 27.2409 17.4704 27.2409 19.285V23.9666C27.2409 25.7813 25.7711 27.2516 23.9572 27.2516H19.2837C17.4698 27.2516 16 28.722 16 30.5366V40.7888C16 42.6034 17.4759 44 19.2898 44H25.3631C27.177 44 28.6468 42.5296 28.6468 40.715L28.6406 31.932V31.9308Z" fill="#121312"/><path d="M41.1004 37.6774H46.8995C48.7894 37.6774 50.3226 39.2117 50.3226 41.1004V46.8995C50.3226 48.7894 48.7882 50.3225 46.8995 50.3225H41.1004C39.2106 50.3225 37.6774 48.7882 37.6774 46.8995V41.1004C37.6774 39.2105 39.2118 37.6774 41.1004 37.6774V37.6774Z" fill="#121312"/></svg>'
)}`;

/**
 * Safe, for apps opened inside Safe{Wallet}. Needs
 * `@safe-global/safe-apps-sdk` and `@safe-global/safe-apps-provider`.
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
  const inIframe = isInIframe();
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
    icon,
    loadAtSetup: mayBeSafe,
    hidden: !inIframe,
    hiddenReason: 'it connects only inside Safe{Wallet}',
    switchChain: false,
    sdk,
    // Bundlers drop the check and its import from production builds
    importSdk:
      process.env.NODE_ENV === 'production'
        ? undefined
        : async () => {
            // The try block marks the optional peers for webpack, as wagmi's connectors do
            try {
              return await Promise.all([
                import(
                  /* turbopackOptional: true */
                  '@safe-global/safe-apps-sdk'
                ),
                import(
                  /* turbopackOptional: true */
                  '@safe-global/safe-apps-provider'
                ),
              ]);
            } catch (error) {
              throw error;
            }
          },
    load: async () => wagmiSafe({ ...parameters, allowedDomains }),
  });
};
