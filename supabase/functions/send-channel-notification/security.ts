export function escapeTelegram(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
export const CHANNEL_RATE = { maxRequests: 5, windowMs: 60_000 };