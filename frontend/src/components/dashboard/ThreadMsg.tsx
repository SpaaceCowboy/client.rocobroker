'use client';
import { Paperclip } from 'lucide-react';
import { fileUrl } from '@/lib/api';
import { ConversationMessage } from './Conversation';

export function ThreadMsg({ role, body, time, attachment, internal }: {
  role: string; body: string; time?: string; attachment?: string; internal?: boolean;
}) {
  return <ConversationMessage sender={internal ? 'یادداشت داخلی' : role === 'client' ? 'کاربر' : 'پشتیبانی'}
    time={time} outgoing={role !== 'client'} internal={internal}>
    {body}
    {attachment && <a href={fileUrl(attachment)} target="_blank" rel="noreferrer" className="mt-2 text-xs underline underline-offset-4 inline-flex items-center gap-1"><Paperclip size={14} strokeWidth={1.8} /> دریافت پیوست</a>}
  </ConversationMessage>;
}
