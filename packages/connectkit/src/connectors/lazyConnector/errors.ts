export class LazyConnectorLoadError extends Error {
  override name = 'LazyConnectorLoadError';
  constructor(message: string, readonly cause: unknown) {
    super(message);
  }
}
