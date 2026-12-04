/**
 * =====================================================================
 * ADMIN LAYOUT — KJT TECHNOLOGIES CMS
 * =====================================================================
 * - Verifies the Supabase session with the Auth server (getUser), then
 *   requires a row in public.admin_profiles. Signed-in users without one
 *   are shown "access denied" and signed out — the database enforces the
 *   same rule through Row Level Security.
 * - 4-hour rolling session window (kept from the previous CMS).
 * - Sidebar navigation (drawer on mobile), top bar, toasts, dialogs and
 *   unsaved-change protection for every CMS page.
 * - noindex: the CMS is never indexed by search engines.
 * =====================================================================
 */
import React, { useCallback, useEffect, useMemo, useRef, useState, Suspense } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Briefcase,
  FileText,
  Image as ImageIcon,
  PanelsTopLeft,
  Inbox,
  Calculator,
  Calendar,
  Mail,
  ExternalLink,
  LogOut,
  Menu,
  X,
  ShieldAlert,
  Loader2,
} from 'lucide-react';
import { BrandLogo } from '../common/BrandLogo';
import { SEOHead } from '../common/SEOHead';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { AdminFeedbackProvider, useNavigationGuard } from '../../admin/ui/feedback';
import { AdminSessionContext, type AdminSession, type AdminRole, roleLabel } from '../../admin/session';
import { Btn, cx } from '../../admin/ui';

const SESSION_KEYS = ['kjt_admin_authenticated', 'kjt_admin_user_email', 'kjt_admin_session_expiry'];
const SESSION_WINDOW_MS = 4 * 60 * 60 * 1000;

interface NavItem {
  label: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
  managerOnly?: boolean;
  match?: string[];
}

const NAV: Array<{ heading: string; items: NavItem[] }> = [
  { heading: 'Overview', items: [{ label: 'Dashboard', path: '/admin/dashboard', icon: LayoutDashboard }] },
  {
    heading: 'Content',
    items: [
      { label: 'Projects', path: '/admin/projects', icon: Briefcase },
      { label: 'Articles & news', path: '/admin/articles', icon: FileText },
      { label: 'Media library', path: '/admin/media', icon: ImageIcon },
      { label: 'Website content', path: '/admin/content', icon: PanelsTopLeft, managerOnly: true },
    ],
  },
  {
    heading: 'Customers',
    items: [
      { label: 'Enquiries', path: '/admin/enquiries', icon: Inbox, managerOnly: true },
      { label: 'Quotations', path: '/admin/quotations', icon: Calculator },
      { label: 'Consultations', path: '/admin/consultations', icon: Calendar },
      { label: 'Newsletter', path: '/admin/newsletter', icon: Mail, managerOnly: true },
    ],
  },
];

type GateState =
  | { kind: 'checking' }
  | { kind: 'ok'; session: AdminSession }
  | { kind: 'denied'; email: string }
  | { kind: 'not-configured' }
  | { kind: 'error'; message: string };

export const AdminLayout: React.FC = () => {
  const navigate = useNavigate();
  const [gate, setGate] = useState<GateState>({ kind: 'checking' });
  const checked = useRef(false);

  const clearLocal = () => SESSION_KEYS.forEach((k) => localStorage.removeItem(k));

  const signOut = useCallback(async () => {
    try {
      await supabase?.auth.signOut();
    } catch {
      /* clear local state regardless */
    }
    clearLocal();
    navigate('/admin/login', { replace: true });
  }, [navigate]);

  useEffect(() => {
    if (checked.current) return;
    checked.current = true;

    if (!isSupabaseConfigured() || !supabase) {
      setGate({ kind: 'not-configured' });
      return;
    }
    const expiry = parseInt(localStorage.getItem('kjt_admin_session_expiry') || '', 10);
    if (!Number.isNaN(expiry) && Date.now() > expiry) {
      signOut();
      return;
    }

    (async () => {
      // getUser() asks the Auth server to validate the token (getSession only reads storage).
      const { data, error } = await supabase!.auth.getUser();
      if (error || !data.user) {
        clearLocal();
        navigate('/admin/login', { replace: true });
        return;
      }
      const { data: profile, error: pErr } = await supabase!
        .from('admin_profiles')
        .select('full_name, role, email')
        .eq('id', data.user.id)
        .maybeSingle();
      if (pErr && !/does not exist/i.test(pErr.message)) {
        setGate({ kind: 'error', message: pErr.message });
        return;
      }
      if (!profile) {
        setGate({ kind: 'denied', email: data.user.email || '' });
        return;
      }
      localStorage.setItem('kjt_admin_authenticated', 'true');
      localStorage.setItem('kjt_admin_user_email', data.user.email || '');
      localStorage.setItem('kjt_admin_session_expiry', String(Date.now() + SESSION_WINDOW_MS));
      const role = (profile.role || 'admin') as AdminRole;
      setGate({
        kind: 'ok',
        session: {
          userId: data.user.id,
          email: data.user.email || profile.email,
          fullName: profile.full_name || data.user.email || 'Administrator',
          role,
          isManager: role === 'superadmin' || role === 'admin',
        },
      });
    })();

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || (!session && event !== 'INITIAL_SESSION')) {
        clearLocal();
        navigate('/admin/login', { replace: true });
      }
    });
    return () => listener.subscription.unsubscribe();
  }, [navigate, signOut]);

  // Rolling expiry: checked every minute; activity extends the window.
  useEffect(() => {
    if (gate.kind !== 'ok') return;
    const bump = () => localStorage.setItem('kjt_admin_session_expiry', String(Date.now() + SESSION_WINDOW_MS));
    window.addEventListener('pointerdown', bump);
    const t = window.setInterval(() => {
      const exp = parseInt(localStorage.getItem('kjt_admin_session_expiry') || '', 10);
      if (!Number.isNaN(exp) && Date.now() > exp) signOut();
    }, 60_000);
    return () => {
      window.removeEventListener('pointerdown', bump);
      window.clearInterval(t);
    };
  }, [gate.kind, signOut]);

  const seo = <SEOHead title="CMS | KJT TECHNOLOGIES" description="KJT TECHNOLOGIES content management." noIndex />;

  if (gate.kind !== 'ok') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface-muted p-4">
        {seo}
        <div className="w-full max-w-md rounded-lg border border-line bg-white p-8 text-center">
          <div className="mb-6 flex justify-center">
            <BrandLogo size="sm" disableLink />
          </div>
          {gate.kind === 'checking' && (
            <p role="status" className="flex items-center justify-center gap-2 text-sm text-ink-muted">
              <Loader2 className="h-4 w-4 animate-spin text-brand-600" /> Verifying your session…
            </p>
          )}
          {gate.kind === 'denied' && (
            <>
              <ShieldAlert className="mx-auto h-10 w-10 text-red-600" aria-hidden="true" />
              <h1 className="mt-3 text-lg font-semibold text-navy-900">Access not permitted</h1>
              <p className="mt-2 text-sm text-ink-muted">
                The account <strong>{gate.email}</strong> is signed in but is not registered as a KJT CMS administrator.
                Ask a super administrator to add it to the administrator list.
              </p>
              <Btn className="mt-6" variant="primary" onClick={signOut}>
                Sign out
              </Btn>
            </>
          )}
          {gate.kind === 'not-configured' && (
            <>
              <h1 className="text-lg font-semibold text-navy-900">CMS database not connected</h1>
              <p className="mt-2 text-sm text-ink-muted">
                Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY for this deployment, then reload.
              </p>
              <Btn className="mt-6" to="/admin/setup" variant="primary">
                Open setup diagnostics
              </Btn>
            </>
          )}
          {gate.kind === 'error' && (
            <>
              <h1 className="text-lg font-semibold text-navy-900">Could not verify your access</h1>
              <p className="mt-2 break-words text-sm text-ink-muted">{gate.message}</p>
              <Btn className="mt-6" variant="secondary" onClick={() => window.location.reload()}>
                Try again
              </Btn>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <AdminSessionContext.Provider value={gate.session}>
      <AdminFeedbackProvider>
        {seo}
        <Shell session={gate.session} onSignOut={signOut} />
      </AdminFeedbackProvider>
    </AdminSessionContext.Provider>
  );
};

const Shell: React.FC<{ session: AdminSession; onSignOut: () => void }> = ({ session, onSignOut }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const guard = useNavigationGuard();
  const [drawer, setDrawer] = useState(false);

  useEffect(() => setDrawer(false), [location.pathname]);
  useEffect(() => {
    document.body.style.overflow = drawer ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [drawer]);

  const groups = useMemo(
    () =>
      NAV.map((g) => ({ ...g, items: g.items.filter((i) => !i.managerOnly || session.isManager) })).filter(
        (g) => g.items.length
      ),
    [session.isManager]
  );

  const isActive = (p: string) => location.pathname === p || location.pathname.startsWith(`${p}/`);
  // Customer data and site-wide settings are for managers. The database
  // enforces this (RLS); this just explains it instead of showing errors.
  const restricted =
    !session.isManager &&
    NAV.some((g) => g.items.some((i) => i.managerOnly && (location.pathname === i.path || location.pathname.startsWith(`${i.path}/`))));
  const go = (e: React.MouseEvent, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    guard(() => navigate(path));
  };

  const initials = session.fullName
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const sidebar = (
    <div className="flex h-full flex-col bg-navy-900 text-slate-300">
      <div className="flex h-16 items-center gap-3 border-b border-white/10 px-5">
        <div className="rounded bg-white px-2 py-1">
          <BrandLogo size="sm" disableLink />
        </div>
        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-accent-300">CMS</span>
      </div>
      <nav aria-label="CMS" className="flex-1 overflow-y-auto px-3 py-4">
        {groups.map((g) => (
          <div key={g.heading} className="mb-5">
            <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{g.heading}</p>
            <ul className="space-y-0.5">
              {g.items.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.path);
                return (
                  <li key={item.path}>
                    <a
                      href={item.path}
                      onClick={(e) => go(e, item.path)}
                      aria-current={active ? 'page' : undefined}
                      className={cx(
                        'relative flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors lg:py-2',
                        active ? 'bg-white/10 text-white' : 'text-slate-300 hover:bg-white/5 hover:text-white'
                      )}
                    >
                      {active && <span className="absolute inset-y-1.5 left-0 w-0.5 rounded bg-accent-400" aria-hidden="true" />}
                      <Icon className={cx('h-[18px] w-[18px]', active ? 'text-accent-300' : 'text-slate-400')} />
                      {item.label}
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <div className="border-t border-white/10 p-3">
        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-slate-300 hover:bg-white/5 hover:text-white"
        >
          <ExternalLink className="h-[18px] w-[18px] text-slate-400" /> View website
        </a>
        <button
          type="button"
          onClick={() => guard(onSignOut)}
          className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm text-slate-300 hover:bg-white/5 hover:text-white"
        >
          <LogOut className="h-[18px] w-[18px] text-slate-400" /> Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-surface-muted text-ink">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">{sidebar}</aside>

      {/* Mobile drawer */}
      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="CMS navigation">
          <div className="absolute inset-0 bg-navy-950/60" onClick={() => setDrawer(false)} />
          <div className="absolute inset-y-0 left-0 w-[17rem] max-w-[85vw] shadow-xl">
            {sidebar}
            <button
              type="button"
              onClick={() => setDrawer(false)}
              aria-label="Close navigation"
              className="absolute right-3 top-4 rounded-md p-1.5 text-slate-300 hover:bg-white/10"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-line bg-white/95 px-4 backdrop-blur sm:px-6">
          <button
            type="button"
            className="-ml-1 rounded-md p-2 text-navy-900 hover:bg-slate-100 lg:hidden"
            aria-label="Open navigation"
            onClick={() => setDrawer(true)}
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="text-sm font-semibold text-navy-900 lg:hidden">KJT CMS</span>
          <div className="ml-auto flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium leading-tight text-navy-900">{session.fullName}</p>
              <p className="text-xs text-ink-subtle">{roleLabel[session.role]}</p>
            </div>
            <span
              className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-600 text-[13px] font-semibold text-white"
              title={session.email}
              aria-hidden="true"
            >
              {initials || 'KT'}
            </span>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Suspense
            fallback={
              <p role="status" className="flex items-center gap-2 py-16 text-sm text-ink-subtle">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading…
              </p>
            }
          >
            {restricted ? (
              <div className="max-w-xl rounded-lg border border-line bg-white p-6" role="alert">
                <h1 className="text-lg font-semibold text-navy-900">You do not have access to this page</h1>
                <p className="mt-2 text-sm text-ink-muted">
                  Enquiries, the newsletter and website settings are available to administrators only. Your role ({roleLabel[session.role]}) can manage
                  projects, articles and images.
                </p>
                <Link to="/admin/dashboard" className="mt-4 inline-block text-sm font-semibold text-brand-700 hover:underline">
                  Go to the dashboard
                </Link>
              </div>
            ) : (
              <Outlet />
            )}
          </Suspense>
        </main>
      </div>
    </div>
  );
};
