import type { ReactNode } from 'react';

type ContactMethod = {
  label: string;
  value: string;
  href: string;
  icon: ReactNode;
  external?: boolean;
};

const METHODS: ContactMethod[] = [
  {
    label: 'تلفن',
    value: '۰۲۱ ۹۲۰۲ ۹۴۹۶',
    href: 'tel:+982192029496',
    icon: <PhoneIcon />,
  },
  {
    label: 'ایمیل',
    value: 'support@rocobroker.com',
    href: 'mailto:support@rocobroker.com',
    icon: <EmailIcon />,
  },
  {
    label: 'پشتیبانی در بله',
    value: '@invesro',
    href: 'https://ble.ir/invesro',
    icon: <ChatBubbleIcon />,
    external: true,
  },
  {
    label: 'کانال اطلاع‌رسانی بله',
    value: '@rocob',
    href: 'https://ble.ir/rocob',
    icon: <BroadcastIcon />,
    external: true,
  },
];

// `compact` is for the signed-in home, where the header's support menu already covers support: an open list (the page supplies the heading), no cards or lede.
export function ContactSection({ compact = false, wide = false }: { compact?: boolean; wide?: boolean }) {
  if (compact) return (
    <div id="contact" className="min-w-0">
      <ul className={`grid grid-cols-1 sm:grid-cols-2 gap-x-8 ${wide ? 'lg:grid-cols-4' : ''}`}>
        {METHODS.map((m) => (
          <li key={m.label} className="border-t border-[var(--line)]">
            <a
              href={m.href}
              target={m.external ? '_blank' : undefined}
              rel={m.external ? 'noreferrer' : undefined}
              className="group flex min-h-16 items-center gap-3 py-4"
            >
              <span className="shrink-0 text-[var(--accent-ink)]">{m.icon}</span>
              <span className="min-w-0">
                <span className="block text-[13px] text-[var(--ink-3)] mb-0.5">{m.label}</span>
                <span className="block truncate text-sm font-medium transition-colors group-hover:text-[var(--accent-ink)]" dir="ltr" style={{ textAlign: 'right' }}>{m.value}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <section id="contact" className="portal-contact py-12 md:py-16">
      <div className="text-center max-w-2xl mx-auto mb-10 md:mb-12">
        <h2 className="text-2xl md:text-3xl font-medium leading-tight mb-3">
          مشکلی دارید؟ تیم پشتیبانی در دسترس شماست.
        </h2>
        <p className="text-[var(--ink-2)] leading-8 text-sm md:text-base">
          از طریق هرکدام از راه‌های زیر با ما در ارتباط باشید — پاسخ‌گو هستیم.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-3xl mx-auto">
        {METHODS.map((m) => (
          <a
            key={m.label}
            href={m.href}
            target={m.external ? '_blank' : undefined}
            rel={m.external ? 'noreferrer' : undefined}
            className="sheet portal-contact-card group flex items-center gap-4 hover:border-[var(--accent)] transition-colors"
          >
            <div className="w-11 h-11 shrink-0 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] flex items-center justify-center text-[var(--accent-ink)] group-hover:bg-[var(--accent)] group-hover:text-[var(--accent-fg)] group-hover:border-transparent transition-colors">
              {m.icon}
            </div>
            <div className="min-w-0">
              <div className="text-[13px] text-[var(--ink-3)] mb-0.5">{m.label}</div>
              <div
                className="text-sm md:text-[15px] font-medium truncate group-hover:text-[var(--accent-ink)] transition-colors"
                dir="ltr"
                style={{ textAlign: 'right' }}
              >
                {m.value}
              </div>
            </div>
          </a>
        ))}
      </div>
    </section>
  );
}

function PhoneIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
    </svg>
  );
}

function EmailIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
      <polyline points="22,6 12,13 2,6" />
    </svg>
  );
}

function ChatBubbleIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  );
}

function BroadcastIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <polygon points="3 11 22 2 13 21 11 13 3 11" />
    </svg>
  );
}
