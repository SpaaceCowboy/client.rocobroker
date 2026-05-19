'use client';
import { Paperclip } from 'lucide-react';
import { fileUrl } from '@/lib/api';
import { formatMessageTime } from '@/lib/time';

export function ThreadMsg({
  role,
  body,
  time,
  attachment,
  internal,
}: {
  role: string;
  body: string;
  time?: string;
  attachment?: string;
  internal?: boolean;
}) {
  const isClient = role === 'client';
  return (
    <div className={`chat-row ${isClient ? 'theirs' : 'mine'}`}>
      <div
        className={`bubble ${isClient ? 'bubble-them' : 'bubble-me'}`}
        style={internal ? { borderColor: 'var(--status-elevated)', borderWidth: 2, borderStyle: 'dashed' } : undefined}
      >
        <div className="eyebrow mb-1" style={{ color: isClient ? 'var(--ink-3)' : 'rgba(10,10,11,0.6)' }}>
          {isClient ? 'کاربر' : internal ? 'یادداشت داخلی' : 'پشتیبانی'}
        </div>
        {body}
        {attachment && (
          <a
            href={fileUrl(attachment)}
            target="_blank"
            rel="noreferrer"
            className="mt-1 text-xs underline opacity-80 inline-flex items-center gap-1"
          >
            <Paperclip size={12} strokeWidth={1.8} /> پیوست
          </a>
        )}
        {time && <span className="msg-time">{formatMessageTime(time)}</span>}
      </div>
    </div>
  );
}
