'use client';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { ConfirmChangeModal, type ChangeRow } from './ConfirmChangeModal';

type Request = { description: string; title?: string; changes?: ChangeRow[]; requireReason?: boolean; destructive?: boolean; confirmLabel?: string };
type Pending = Request & { resolve: (reason: string | null) => void };
let active: Pending | null = null;
let notify: ((request: Pending | null) => void) | null = null;

export function confirmAction(request: Request): Promise<string | null> {
  // Ignore a second activation while a protected action already awaits confirmation.
  if (active || !notify) return Promise.resolve(null);
  return new Promise(resolve => { active = { ...request, resolve }; notify?.(active); });
}

export function ConfirmActionHost() {
  const [pending, setPending] = useState<Pending | null>(null);
  const pathname = usePathname();
  useEffect(() => {
    notify = setPending;
    return () => { active?.resolve(null); active = null; notify = null; };
  }, []);
  useEffect(() => { active?.resolve(null); active = null; setPending(null); }, [pathname]);
  function settle(reason: string | null) {
    const request = active; active = null; setPending(null); request?.resolve(reason);
  }
  if (!pending) return null;
  return <ConfirmChangeModal
    title={pending.title || 'تایید عملیات'} description={pending.description}
    changes={pending.changes || []} busy={false} requireReason={pending.requireReason ?? false}
    destructive={pending.destructive} confirmLabel={pending.confirmLabel || 'تایید و اعمال'}
    onCancel={() => settle(null)} onConfirm={reason => settle(reason)}
  />;
}
