import { vi } from 'vitest';

export const appOrigin = 'https://my.app';

type FakeWindow = {
  parent: unknown;
  location: { origin: string; ancestorOrigins?: string[] };
};

export const stubTopWindow = () => {
  const fakeWindow: FakeWindow = {
    parent: undefined,
    location: { origin: appOrigin },
  };
  fakeWindow.parent = fakeWindow;
  vi.stubGlobal('window', fakeWindow);
  vi.stubGlobal('document', { referrer: '' });
};

export const stubIframe = ({
  ancestorOrigin,
  referrer = '',
}: { ancestorOrigin?: string; referrer?: string } = {}) => {
  const fakeWindow: FakeWindow = {
    parent: {},
    location: {
      origin: appOrigin,
      ancestorOrigins: ancestorOrigin ? [ancestorOrigin] : undefined,
    },
  };
  vi.stubGlobal('window', fakeWindow);
  vi.stubGlobal('document', { referrer });
};

export const stubWindow = (parentOrigin?: string) => {
  if (parentOrigin) {
    stubIframe({ ancestorOrigin: parentOrigin });
    return;
  }
  stubTopWindow();
};
