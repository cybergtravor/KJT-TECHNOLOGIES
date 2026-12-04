/** KJT CMS — accessible "more actions" dropdown used in data tables. */
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MoreHorizontal } from 'lucide-react';
import { cx } from './index';

export interface MenuAction {
  label: string;
  icon?: React.ReactNode;
  onSelect: () => void;
  tone?: 'danger';
  hidden?: boolean;
  disabled?: boolean;
}

export const ActionMenu: React.FC<{ label: string; actions: Array<MenuAction | 'divider'> }> = ({ label, actions }) => {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const btn = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const visible = actions.filter((a) => a === 'divider' || !a.hidden);

  useLayoutEffect(() => {
    if (!open || !btn.current) return;
    const r = btn.current.getBoundingClientRect();
    const width = 220;
    const height = menu.current?.offsetHeight || 240;
    const top = r.bottom + 4 + height > window.innerHeight ? Math.max(8, r.top - height - 4) : r.bottom + 4;
    setPos({ top, left: Math.max(8, Math.min(window.innerWidth - width - 8, r.right - width)) });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e.type === 'keydown' && (e as KeyboardEvent).key !== 'Escape') return;
      if (e.type === 'mousedown' && (menu.current?.contains(e.target as Node) || btn.current?.contains(e.target as Node))) return;
      setOpen(false);
      if (e.type === 'keydown') btn.current?.focus();
    };
    window.addEventListener('mousedown', close);
    window.addEventListener('keydown', close);
    window.addEventListener('scroll', () => setOpen(false), { once: true, capture: true });
    menu.current?.querySelector<HTMLButtonElement>('button:not([disabled])')?.focus();
    return () => {
      window.removeEventListener('mousedown', close);
      window.removeEventListener('keydown', close);
    };
  }, [open]);

  return (
    <>
      <button
        ref={btn}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-transparent text-ink-muted hover:border-line hover:bg-white hover:text-navy-900 focus-visible:outline-2 focus-visible:outline-brand-600"
      >
        <MoreHorizontal className="h-5 w-5" />
      </button>
      {open &&
        createPortal(
          <div
            ref={menu}
            role="menu"
            aria-label={label}
            style={{ top: pos.top, left: pos.left }}
            className="fixed z-[75] w-[220px] rounded-md border border-line bg-white py-1 shadow-lg"
            onKeyDown={(e) => {
              if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
              e.preventDefault();
              const items: HTMLButtonElement[] = menu.current ? Array.from(menu.current.querySelectorAll<HTMLButtonElement>('button:not([disabled])')) : [];
              const i = items.indexOf(document.activeElement as HTMLButtonElement);
              items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
            }}
          >
            {visible.map((a, i) =>
              a === 'divider' ? (
                <div key={`d${i}`} className="my-1 border-t border-line" role="separator" />
              ) : (
                <button
                  key={a.label}
                  type="button"
                  role="menuitem"
                  disabled={a.disabled}
                  onClick={() => {
                    setOpen(false);
                    a.onSelect();
                  }}
                  className={cx(
                    'flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-sm focus:outline-none disabled:opacity-50 sm:py-2',
                    a.tone === 'danger' ? 'text-red-700 hover:bg-red-50 focus:bg-red-50' : 'text-ink hover:bg-slate-50 focus:bg-slate-50'
                  )}
                >
                  {a.icon && <span className="flex h-4 w-4 items-center justify-center text-current opacity-80">{a.icon}</span>}
                  {a.label}
                </button>
              )
            )}
          </div>,
          document.body
        )}
    </>
  );
};
