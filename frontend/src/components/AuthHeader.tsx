import Link from 'next/link';
import { Brand } from './Header';
import { ThemeToggle } from './ThemeToggle';

// Header for the pages that are themselves a sign-in/recovery form: no app nav and no sign-up slab,
// just the brand, the theme and one way to the neighbouring flow.
export function AuthHeader({ link }: { link: { href: string; label: string } }) {
  return (
    <header className="portal-header">
      <div className="portal-header-frame">
        <Brand />
        <div className="portal-header-actions">
          <ThemeToggle />
          <Link className="portal-login" href={link.href}>{link.label}</Link>
        </div>
      </div>
    </header>
  );
}
