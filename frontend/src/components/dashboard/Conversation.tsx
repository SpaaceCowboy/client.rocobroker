'use client';
import { useRef, type ReactNode } from 'react';
import { ArrowUpLeft, ChevronDown, LockKeyhole, Paperclip, X } from 'lucide-react';
import { formatMessageTime } from '@/lib/time';

export function ConversationTools({ label = 'مدیریت گفتگو', children }: { label?: string; children: ReactNode }) {
  return <details className="conversation-tools">
    <summary tabIndex={0} onKeyDown={event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        const details = event.currentTarget.parentElement as HTMLDetailsElement;
        details.open = !details.open;
      }
    }}>{label}<ChevronDown size={15} strokeWidth={1.8} aria-hidden /></summary>
    <div className="conversation-tools-body">{children}</div>
  </details>;
}

export function ConversationMessage({ sender, time, outgoing = false, internal = false, children }: {
  sender: string; time?: string; outgoing?: boolean; internal?: boolean; children: ReactNode;
}) {
  return <div className="conversation-line" data-side={outgoing ? 'outgoing' : 'incoming'} data-internal={internal || undefined}>
    <article className="conversation-message">
      <div className="conversation-message-meta">
        <span className="conversation-sender">{internal && <LockKeyhole size={13} strokeWidth={1.8} aria-hidden />}{sender}</span>
        {time && <time dateTime={time} title={new Date(time).toLocaleString('fa-IR')}>{formatMessageTime(time)}</time>}
      </div>
      <div className="conversation-message-body" dir="auto">{children}</div>
    </article>
  </div>;
}

export function ConversationComposer({ value, onChange, onSend, label, placeholder, busy = false, internal = false,
  onFile, accept, attachment, toolbar,
}: {
  value: string; onChange: (value: string) => void; onSend: () => void;
  label: string; placeholder: string; busy?: boolean; internal?: boolean;
  onFile?: (file: File) => void; accept?: string;
  attachment?: { name: string; remove: () => void; upload?: () => void; uploading?: boolean };
  toolbar?: ReactNode;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  return <div className="conversation-composer" data-internal={internal || undefined}>
    {internal && <p className="conversation-private-hint"><LockKeyhole size={14} aria-hidden />فقط برای کارشناسان؛ کاربر این یادداشت را نمی‌بیند.</p>}
    {attachment && <div className="conversation-attachment">
      <Paperclip size={15} aria-hidden /><span dir="auto">{attachment.name}</span>
      <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label="حذف پیوست" onClick={attachment.remove}><X size={15} /></button>
      {attachment.upload && <button type="button" className="btn btn-outline btn-sm" disabled={attachment.uploading} onClick={attachment.upload}>{attachment.uploading ? 'در حال ارسال…' : 'ارسال پیوست'}</button>}
    </div>}
    <textarea disabled={busy} aria-label={label} placeholder={placeholder} value={value} rows={2}
      onChange={e => onChange(e.target.value)}
      onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); if (value.trim() && !busy) onSend(); } }}
    />
    <div className="conversation-composer-footer">
      <div className="conversation-composer-options">
        {onFile && <>
          <input ref={fileRef} type="file" hidden accept={accept} onChange={e => { const file = e.target.files?.[0]; if (file) onFile(file); e.target.value = ''; }} />
          <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label="انتخاب پیوست" title="انتخاب پیوست" disabled={busy} onClick={() => fileRef.current?.click()}><Paperclip size={17} strokeWidth={1.8} /></button>
        </>}
        {toolbar}
        <span className="conversation-key-hint"><kbd dir="ltr">Shift + Enter</kbd> خط جدید</span>
      </div>
      <button type="button" className="btn btn-primary btn-sm" onClick={onSend} disabled={busy || !value.trim()}>
        {busy ? 'در حال ارسال…' : 'ارسال'}<ArrowUpLeft size={16} strokeWidth={1.8} aria-hidden />
      </button>
    </div>
  </div>;
}
