export const defaultSafeAllowedDomains = [
  /^https:\/\/app\.safe\.global$/,
  /^https:\/\/(app\.)?gnosis-safe\.io$/,
];

export const isInIframe = () =>
  typeof window !== 'undefined' && window.parent !== window;

export const getParentOrigin = () => {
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

export const mayBeInsideSafe = (allowedDomains: RegExp[]) => {
  if (!isInIframe()) {
    return false;
  }
  const parentOrigin = getParentOrigin();
  if (!parentOrigin) {
    return true;
  }
  const isParentTheAppItself = parentOrigin === window.location.origin;
  if (isParentTheAppItself) {
    return true;
  }
  const isParentAllowed = allowedDomains.some((domain) =>
    domain.test(parentOrigin)
  );
  return isParentAllowed;
};
