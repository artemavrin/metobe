// A key in an API's address (ARCH §17.8): the user may paste the whole address as the service shows it (a webhook),
// or only its part after the API's base. The server keeps the part; here a pasted address is checked to be under the
// base before it goes.

/** A whole address must start with the API's base; a part alone is taken as it is. */
export const fitsBase = (value: string, base: string | undefined) => {
  const pasted = value.trim();
  return (
    !base ||
    !/^https?:\/\//iu.test(pasted) ||
    pasted.startsWith(`${base.replace(/\/+$/u, "")}/`)
  );
};
