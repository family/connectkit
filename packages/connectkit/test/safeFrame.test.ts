import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  defaultSafeAllowedDomains,
  mayBeInsideSafe,
} from '../src/connectors/safeFrame';
import { appOrigin, stubIframe, stubTopWindow } from './fakeWindow';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('mayBeInsideSafe', () => {
  it('is false outside an iframe', () => {
    stubTopWindow();
    expect(mayBeInsideSafe(defaultSafeAllowedDomains)).toBe(false);
  });

  it('is false without a window', () => {
    vi.stubGlobal('window', undefined);
    expect(mayBeInsideSafe(defaultSafeAllowedDomains)).toBe(false);
  });

  it('is true when the parent origin is unreadable', () => {
    stubIframe();
    expect(mayBeInsideSafe(defaultSafeAllowedDomains)).toBe(true);
  });

  it('is true when the parent origin is reported as "null"', () => {
    stubIframe({ ancestorOrigin: 'null' });
    expect(mayBeInsideSafe(defaultSafeAllowedDomains)).toBe(true);
  });

  it('is true when the referrer has an opaque origin', () => {
    stubIframe({ referrer: 'data:text/html,hello' });
    expect(mayBeInsideSafe(defaultSafeAllowedDomains)).toBe(true);
  });

  it('is true when the parent is the app itself', () => {
    stubIframe({ ancestorOrigin: appOrigin });
    expect(mayBeInsideSafe(defaultSafeAllowedDomains)).toBe(true);
  });

  it.each([
    'https://app.safe.global',
    'https://gnosis-safe.io',
    'https://app.gnosis-safe.io',
  ])('is true when the parent is %s', (ancestorOrigin) => {
    stubIframe({ ancestorOrigin });
    expect(mayBeInsideSafe(defaultSafeAllowedDomains)).toBe(true);
  });

  it('reads the parent from the referrer when ancestorOrigins is missing', () => {
    stubIframe({ referrer: 'https://app.safe.global/apps/open?safe=eth:0x1' });
    expect(mayBeInsideSafe(defaultSafeAllowedDomains)).toBe(true);

    stubIframe({ referrer: 'https://other.app/page' });
    expect(mayBeInsideSafe(defaultSafeAllowedDomains)).toBe(false);
  });

  it.each([
    'https://other.app',
    'http://app.safe.global',
    'https://app.safe.global.evil.com',
    'https://evil-app.safe.global',
    'https://appxsafe.global',
    'https://safe.global',
    'https://evil.gnosis-safe.io',
    'https://gnosis-safe.io.evil.com',
  ])('is false when the parent is %s', (ancestorOrigin) => {
    stubIframe({ ancestorOrigin });
    expect(mayBeInsideSafe(defaultSafeAllowedDomains)).toBe(false);
  });

  it('checks the allowed domains it is given', () => {
    stubIframe({ ancestorOrigin: 'https://safe.my-company.com' });
    expect(mayBeInsideSafe(defaultSafeAllowedDomains)).toBe(false);
    expect(mayBeInsideSafe([/^https:\/\/safe\.my-company\.com$/])).toBe(true);
  });
});
