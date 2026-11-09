export function safeAuthRedirect(next: string | null, origin: string): string {
  if (!next) return '/';
  try {
    const url = new URL(next, origin);
    if (url.origin !== origin || url.pathname.startsWith('//')) return '/';
    // Return only a path, never a URL that the browser can reinterpret as external.
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return '/';
  }
}