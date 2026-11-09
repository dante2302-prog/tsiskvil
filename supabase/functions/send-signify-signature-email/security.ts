export function allowedSigningUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port &&
      ['signify.ge', 'portal.signifyapp.com'].includes(url.hostname);
  } catch { return false; }
}
export function canSendSigningEmail(roles: string[], userId: string, initiatedBy: string | null) {
  return roles.some(role => role === 'admin' || role === 'hr_manager') || initiatedBy === userId;
}