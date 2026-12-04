/**
 * KJT CMS — notifications, confirmation dialogs and unsaved-change protection.
 *
 *   const toast = useToast();        toast.success('Saved');  toast.error('…');
 *   const confirm = useConfirm();    if (await confirm({ title, message, tone: 'danger' })) …
 *   useUnsavedChanges(isDirty);      // warns on tab close AND on CMS navigation
 *   const guard = useNavigationGuard(); guard(() => navigate('/admin/x'));
 */
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, X, AlertTriangle } from 'lucide-react';
import { Btn, cx } from './index';

// ---------------------------------------------------------------------
// Toasts
// ---------------------------------------------------------------------
type ToastTone = 'success' | 'error' | 'info';
interface ToastItem {
  id: number;
  tone: ToastTone;
  title: string;
  detail?: string;
}
interface ToastApi {
  success: (title: string, detail?: string) => void;
  error: (title: string, detail?: string) => void;
  info: (title: string, detail?: string) => void;
}
const ToastCtx = createContext<ToastApi | null>(null);

// ---------------------------------------------------------------------
// Confirm
// ---------------------------------------------------------------------
export interface ConfirmOptions {
  title: string;
  message?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
  /** User must type this text to enable the confirm button (for irreversible actions). */
  requireText?: string;
}
type ConfirmFn = (o: ConfirmOptions) => Promise<boolean>;
const ConfirmCtx = createContext<ConfirmFn | null>(null);

// ---------------------------------------------------------------------
// Navigation guard (BrowserRouter has no route blocker, so CMS links ask here)
// ---------------------------------------------------------------------
interface GuardApi {
  setDirty: (key: string, dirty: boolean) => void;
  guard: (proceed: () => void) => void;
}
const GuardCtx = createContext<GuardApi | null>(null);

export const AdminFeedbackProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const push = useCallback((tone: ToastTone, title: string, detail?: string) => {
    const id = nextId.current++;
    setToasts((t) => [...t.slice(-3), { id, tone, title, detail }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === 'error' ? 9000 : 4500);
  }, []);
  const toastApi = useRef<ToastApi>({
    success: (a, b) => push('success', a, b),
    error: (a, b) => push('error', a, b),
    info: (a, b) => push('info', a, b),
  }).current;

  const [dialog, setDialog] = useState<(ConfirmOptions & { resolve: (v: boolean) => void }) | null>(null);
  const [typed, setTyped] = useState('');
  const confirm = useCallback<ConfirmFn>(
    (o) =>
      new Promise<boolean>((resolve) => {
        setTyped('');
        setDialog({ ...o, resolve });
      }),
    []
  );
  const close = (v: boolean) => {
    dialog?.resolve(v);
    setDialog(null);
  };

  useEffect(() => {
    if (!dialog) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dialog]);

  const dirtyKeys = useRef(new Set<string>());
  const guardApi = useRef<GuardApi>({
    setDirty: (key, dirty) => {
      if (dirty) dirtyKeys.current.add(key);
      else dirtyKeys.current.delete(key);
    },
    guard: async (proceed) => {
      if (dirtyKeys.current.size === 0) return proceed();
      const ok = await confirm({
        title: 'Leave without saving?',
        message: 'You have changes that have not been saved. If you leave this page now, they will be lost.',
        confirmLabel: 'Leave page',
        cancelLabel: 'Stay and keep editing',
        tone: 'danger',
      });
      if (ok) {
        dirtyKeys.current.clear();
        proceed();
      }
    },
  }).current;

  return (
    <ToastCtx.Provider value={toastApi}>
      <ConfirmCtx.Provider value={confirm}>
        <GuardCtx.Provider value={guardApi}>
          {children}

          {/* Toast stack */}
          <div aria-live="polite" className="pointer-events-none fixed inset-x-3 bottom-3 z-[80] flex flex-col items-end gap-2 sm:inset-x-auto sm:right-5 sm:bottom-5">
            {toasts.map((t) => {
              const Icon = t.tone === 'success' ? CheckCircle2 : t.tone === 'error' ? AlertCircle : Info;
              return (
                <div
                  key={t.id}
                  role={t.tone === 'error' ? 'alert' : 'status'}
                  className={cx(
                    'pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-md border bg-white p-3.5 shadow-lg sm:w-96',
                    t.tone === 'success' && 'border-emerald-200',
                    t.tone === 'error' && 'border-red-200',
                    t.tone === 'info' && 'border-brand-100'
                  )}
                >
                  <Icon
                    className={cx(
                      'mt-0.5 h-5 w-5 flex-shrink-0',
                      t.tone === 'success' && 'text-emerald-600',
                      t.tone === 'error' && 'text-red-600',
                      t.tone === 'info' && 'text-brand-600'
                    )}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-navy-900">{t.title}</p>
                    {t.detail && <p className="mt-0.5 break-words text-[13px] text-ink-muted">{t.detail}</p>}
                  </div>
                  <button
                    type="button"
                    aria-label="Dismiss notification"
                    onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))}
                    className="rounded p-0.5 text-slate-400 hover:text-slate-600"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Confirmation dialog */}
          {dialog && (
            <div className="fixed inset-0 z-[90] flex items-end justify-center bg-navy-950/50 p-3 sm:items-center" onMouseDown={() => close(false)}>
              <div
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="cms-confirm-title"
                className="w-full max-w-md rounded-lg bg-white shadow-xl"
                onMouseDown={(e) => e.stopPropagation()}
              >
                <div className="flex gap-4 p-5">
                  <div
                    className={cx(
                      'flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full',
                      dialog.tone === 'danger' ? 'bg-red-50 text-red-600' : 'bg-brand-50 text-brand-600'
                    )}
                  >
                    <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 id="cms-confirm-title" className="text-base font-semibold text-navy-900">
                      {dialog.title}
                    </h2>
                    {dialog.message && <div className="mt-1.5 text-sm text-ink-muted">{dialog.message}</div>}
                    {dialog.requireText && (
                      <label className="mt-4 block text-[13px] text-ink-muted">
                        Type <strong className="font-semibold text-navy-900">{dialog.requireText}</strong> to confirm
                        <input
                          autoFocus
                          value={typed}
                          onChange={(e) => setTyped(e.target.value)}
                          className="mt-1.5 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
                        />
                      </label>
                    )}
                  </div>
                </div>
                <div className="flex flex-col-reverse gap-2 border-t border-line bg-slate-50 px-5 py-3 sm:flex-row sm:justify-end rounded-b-lg">
                  <Btn variant="secondary" onClick={() => close(false)} autoFocus={!dialog.requireText}>
                    {dialog.cancelLabel || 'Cancel'}
                  </Btn>
                  <Btn
                    variant={dialog.tone === 'danger' ? 'danger' : 'primary'}
                    onClick={() => close(true)}
                    disabled={Boolean(dialog.requireText) && typed.trim() !== dialog.requireText}
                  >
                    {dialog.confirmLabel || 'Confirm'}
                  </Btn>
                </div>
              </div>
            </div>
          )}
        </GuardCtx.Provider>
      </ConfirmCtx.Provider>
    </ToastCtx.Provider>
  );
};

export const useToast = () => {
  const c = useContext(ToastCtx);
  if (!c) throw new Error('useToast must be used inside AdminFeedbackProvider');
  return c;
};

export const useConfirm = () => {
  const c = useContext(ConfirmCtx);
  if (!c) throw new Error('useConfirm must be used inside AdminFeedbackProvider');
  return c;
};

export const useNavigationGuard = () => {
  const c = useContext(GuardCtx);
  return c ? c.guard : (proceed: () => void) => proceed();
};

/** Warn before closing the tab or leaving via CMS navigation while `dirty`. */
export function useUnsavedChanges(dirty: boolean, key = 'editor') {
  const c = useContext(GuardCtx);
  useEffect(() => {
    c?.setDirty(key, dirty);
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      c?.setDirty(key, false);
    };
  }, [dirty, key, c]);
}
