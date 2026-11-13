const DEFAULT_ORIGIN = 'https://talentos.space';
const ALLOWED_ORIGINS = new Set([DEFAULT_ORIGIN, 'https://tsiskvil.lovable.app', 'https://test.talentos.ge']);

export function recoveryRedirect(loginUrl?: string): string {
  try {
    const url = new URL(loginUrl ?? DEFAULT_ORIGIN);
    if (!url.username && !url.password && ALLOWED_ORIGINS.has(url.origin)) return `${url.origin}/reset-password`;
  } catch { /* Use the trusted default. */ }
  return `${DEFAULT_ORIGIN}/reset-password`;
}