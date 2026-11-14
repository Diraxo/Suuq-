'use client';

import { useState } from 'react';
import { Button } from '@/components/Button';
import { ChevronDown } from '@/lib/icons';

export type AdminMenuItem = { label: string; hint: string; danger?: boolean; onClick: () => void };

// One button that opens a short list of related actions, each with a one-line explanation, so an admin screen never
// turns into a wall of equally loud buttons. Destructive items are red text inside the list, not red filled pills.
export function AdminActionMenu({ label, items }: { label: string; items: AdminMenuItem[] }) {
  const [open, setOpen] = useState(false);
  if (items.length === 0) return null;
  return (
    <div className="relative">
      <Button variant="outline" size="md" className="w-full justify-between" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span>{label}</span>
        <ChevronDown size={16} />
      </Button>
      {open && (
        <>
          <button type="button" tabIndex={-1} aria-hidden="true" className="fixed inset-0 z-30 cursor-default" onClick={() => setOpen(false)} />
          <ul role="menu" className="absolute inset-x-0 top-full z-40 mt-1 overflow-hidden rounded-lg border border-border bg-surface shadow-lg">
            {items.map((it) => (
              <li key={it.label} role="none" className="border-b border-border last:border-b-0">
                <button
                  role="menuitem"
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    it.onClick();
                  }}
                  className="block w-full px-3 py-2.5 text-left hover:bg-inputBackground"
                >
                  <span className={`block text-sm font-semibold ${it.danger ? 'text-error' : 'text-textPrimary'}`}>{it.label}</span>
                  <span className="block text-xs text-textMuted">{it.hint}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
