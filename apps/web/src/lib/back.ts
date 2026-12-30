// Where to go after signing in: a page of this site, whatever was asked for
export const backTo = (path: unknown) =>
  typeof path === 'string' && /^\/(ko|en)(\/[\w-]+)*$/.test(path) ? path : '/';

// Relative, so it holds behind a proxy that hides the site's own address
export const goTo = (location: string) =>
  new Response(null, { status: 303, headers: { location } });
export const failedAt = (back: string) => goTo(`${back}?signin=failed`);
