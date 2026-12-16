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

/** True inside an iframe whose parent is one of `allowedDomains`. */
export const isInSafeFrame = (allowedDomains = defaultSafeAllowedDomains) => {
  if (!isInIframe()) {
    return false;
  }
  const parentOrigin = getParentOrigin();
  return (
    !!parentOrigin && allowedDomains.some((domain) => domain.test(parentOrigin))
  );
};
