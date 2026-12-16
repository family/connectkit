import type { LazyConnectorLoadError } from '../connectors/lazyConnector';

/** In development, the install hint of a wallet whose SDK isn't installed. Otherwise undefined, for the generic failure copy. */
export const getLoadErrorMessage = (error: unknown) => {
  if (process.env.NODE_ENV !== 'production') {
    const loadError = error as Partial<LazyConnectorLoadError> | undefined;
    if (
      loadError?.name === 'LazyConnectorLoadError' &&
      loadError.missingSdk?.length
    ) {
      return loadError.message;
    }
  }
  return undefined;
};
