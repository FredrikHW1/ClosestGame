import { notify } from '../net';

/** shareable link, or null when the game was opened straight from a file */
export function roomLink(code: string): string | null {
  if (location.protocol !== 'http:' && location.protocol !== 'https:') return null;
  return `${location.origin}${location.pathname}${location.search}#${code}`;
}

/** clipboard API needs https; fall back to execCommand for plain http */
export async function copyText(text: string) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through */
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  ta.remove();
  return ok;
}

export async function copyRoomLink(code: string) {
  const link = roomLink(code);
  const ok = await copyText(link ?? code);
  notify(ok ? (link ? 'Invite link copied!' : 'Room code copied!') : `Share this: ${link ?? code}`);
}
