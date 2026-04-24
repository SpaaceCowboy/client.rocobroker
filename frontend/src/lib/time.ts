// #3 — Persian-friendly relative + absolute time formatting for chat/tickets

const fa = (n: number | string) =>
  String(n).replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[+d]);

export function formatMessageTime(input: string | Date): string {
  const d = typeof input === 'string' ? new Date(input) : input;
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHr = Math.floor(diffMin / 60);

  if (diffSec < 60) return 'همین الان';
  if (diffMin < 60) return fa(diffMin) + ' دقیقه پیش';

  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();

  if (sameDay && diffHr < 12) {
    return fa(d.getHours().toString().padStart(2, '0')) + ':' + fa(d.getMinutes().toString().padStart(2, '0'));
  }

  // Older than today — full date using Persian (Gregorian) calendar
  const date = d.toLocaleDateString('fa-IR-u-nu-arab');
  const time = fa(d.getHours().toString().padStart(2, '0')) + ':' + fa(d.getMinutes().toString().padStart(2, '0'));
  return date + ' ' + time;
}
