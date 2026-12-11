export interface Route {
  path: string;
  params: URLSearchParams;
}

export function parseHash(hash: string): Route {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  const q = raw.indexOf('?');
  const pathPart = q === -1 ? raw : raw.slice(0, q);
  const query = q === -1 ? '' : raw.slice(q + 1);
  return { path: '/' + pathPart.split('/').filter(Boolean).join('/'), params: new URLSearchParams(query) };
}

export function hrefFor(path: string, params?: URLSearchParams | Record<string, string>): string {
  const q = params ? new URLSearchParams(params).toString() : '';
  return `#${path}${q ? `?${q}` : ''}`;
}

export function navigate(
  path: string,
  params?: URLSearchParams | Record<string, string>,
  opts?: { replace?: boolean },
): void {
  const href = hrefFor(path, params);
  if (opts?.replace) window.location.replace(href);
  else window.location.hash = href;
}
