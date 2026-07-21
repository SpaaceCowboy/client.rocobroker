export type StaffChatShare = {
  type: 'customer' | 'ticket' | 'task' | 'account_request';
  id: string;
  label: string;
};

export const STAFF_CHAT_AVAILABLE = false;

export function shareToStaffChat(context: StaffChatShare) {
  window.dispatchEvent(new CustomEvent<StaffChatShare>('staff-chat:share', { detail: context }));
}

export function staffChatShareUrl(context: StaffChatShare) {
  const params = new URLSearchParams({
    tab: 'staff_chat',
    shareType: context.type,
    shareId: context.id,
    shareLabel: context.label,
  });
  return `/dashboard?${params.toString()}`;
}
