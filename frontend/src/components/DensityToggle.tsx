// Comfortable / compact toggle for the dashboard. Mirrors ThemeToggle's
// idiom: persists to localStorage and applies a `data-density` attribute
// on <html>. CSS rules in globals.css scope off that attribute, so any
// list-item / sheet-pad picks up the new spacing automatically.
'use client';
import { useEffect, useState } from 'react';

type Density = 'comfortable' | 'compact';

export function DensityToggle() {
  const [density, setDensity] = useState<Density>('comfortable');

  useEffect(() => {
    const saved = (localStorage.getItem('dashboard:density') as Density) || 'comfortable';
    setDensity(saved);
    document.documentElement.setAttribute('data-density', saved);
  }, []);

  function toggle() {
    const next: Density = density === 'comfortable' ? 'compact' : 'comfortable';
    setDensity(next);
    localStorage.setItem('dashboard:density', next);
    document.documentElement.setAttribute('data-density', next);
  }

  return (
    <button
      className="btn btn-ghost btn-icon"
      onClick={toggle}
      aria-label="تغییر چگالی نمایش"
      title={density === 'comfortable' ? 'حالت فشرده' : 'حالت راحت'}
    >
      {density === 'comfortable' ? (
        // Three wide rows = comfortable
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <line x1="3" y1="6"  x2="21" y2="6"  />
          <line x1="3" y1="12" x2="21" y2="12" />
          <line x1="3" y1="18" x2="21" y2="18" />
        </svg>
      ) : (
        // Five tight rows = compact
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <line x1="3" y1="5"  x2="21" y2="5"  />
          <line x1="3" y1="9"  x2="21" y2="9"  />
          <line x1="3" y1="13" x2="21" y2="13" />
          <line x1="3" y1="17" x2="21" y2="17" />
          <line x1="3" y1="21" x2="21" y2="21" />
        </svg>
      )}
    </button>
  );
}
