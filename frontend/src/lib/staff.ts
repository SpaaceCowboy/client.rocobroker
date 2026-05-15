// Display label for any user reference embedded in API responses.
//
// Staff (support/admin) accounts are seeded with placeholder firstName/
// lastName ("Support User", "Admin User") and identify each other by an
// editable handle (`username`) or, failing that, by their email. Clients
// use their real first+last name.
export function displayName(u: any): string {
  if (!u) return '—';
  if (u.role === 'support' || u.role === 'admin') {
    return u.username || u.email || '—';
  }
  const full = [u.firstName, u.lastName].filter(Boolean).join(' ');
  return full || u.email || '—';
}
