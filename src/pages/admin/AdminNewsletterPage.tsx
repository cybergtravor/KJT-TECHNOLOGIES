/**
 * =====================================================================
 * ADMIN — NEWSLETTER SUBSCRIBERS
 * =====================================================================
 * Lists public.newsletter_subscribers using the signed-in administrator's
 * Supabase session. Row Level Security only returns rows to users listed
 * in public.admin_profiles (see supabase/migration_newsletter.sql).
 * =====================================================================
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Loader2, RefreshCw, Search, Trash2, UserMinus, UserPlus } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';

interface Subscriber {
  id: string;
  email: string;
  status: 'active' | 'unsubscribed';
  source: string;
  subscribed_at: string;
  unsubscribed_at: string | null;
  welcome_email_sent_at: string | null;
}

const fmt = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '—';

export const AdminNewsletterPage: React.FC = () => {
  const [rows, setRows] = useState<Subscriber[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'unsubscribed'>('active');
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!isSupabaseConfigured() || !supabase) {
      setLoading(false);
      setError('Supabase is not configured for this deployment, so subscribers cannot be loaded.');
      return;
    }
    setLoading(true);
    setError('');
    const { data, error: err } = await supabase
      .from('newsletter_subscribers')
      .select('id,email,status,source,subscribed_at,unsubscribed_at,welcome_email_sent_at')
      .order('subscribed_at', { ascending: false })
      .limit(5000);
    if (err) {
      setError(
        err.code === '42P01' || /does not exist/i.test(err.message)
          ? 'The newsletter table does not exist yet. Run supabase/migration_newsletter.sql in the Supabase SQL editor.'
          : `Could not load subscribers: ${err.message}`
      );
      setRows([]);
    } else {
      setRows((data as Subscriber[]) || []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => (filter === 'all' || r.status === filter) && (!q || r.email.includes(q)));
  }, [rows, query, filter]);

  const activeCount = rows.filter((r) => r.status === 'active').length;

  const setStatus = async (row: Subscriber, status: Subscriber['status']) => {
    if (!supabase) return;
    setBusyId(row.id);
    const patch =
      status === 'unsubscribed'
        ? { status, unsubscribed_at: new Date().toISOString(), updated_at: new Date().toISOString() }
        : { status, unsubscribed_at: null, updated_at: new Date().toISOString() };
    const { error: err } = await supabase.from('newsletter_subscribers').update(patch).eq('id', row.id);
    setBusyId(null);
    if (err) return setError(`Update failed: ${err.message}`);
    setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, ...patch } as Subscriber : r)));
  };

  const remove = async (row: Subscriber) => {
    if (!supabase) return;
    if (!window.confirm(`Permanently delete ${row.email}? This cannot be undone.`)) return;
    setBusyId(row.id);
    const { error: err } = await supabase.from('newsletter_subscribers').delete().eq('id', row.id);
    setBusyId(null);
    if (err) return setError(`Delete failed: ${err.message}`);
    setRows((prev) => prev.filter((r) => r.id !== row.id));
  };

  const exportCsv = () => {
    const header = ['email', 'status', 'source', 'subscribed_at', 'unsubscribed_at'];
    const lines = visible.map((r) =>
      [r.email, r.status, r.source, r.subscribed_at, r.unsubscribed_at || '']
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(',')
    );
    const blob = new Blob([[header.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `newsletter-subscribers-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Newsletter subscribers</h1>
          <p className="mt-1 text-sm text-slate-400">
            {loading ? 'Loading…' : `${activeCount} active of ${rows.length} total`}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-2 rounded-md border border-slate-700 px-3 py-2 text-sm text-slate-200 hover:bg-slate-800"
          >
            <RefreshCw className="h-4 w-4" /> Refresh
          </button>
          <button
            type="button"
            onClick={exportCsv}
            disabled={!visible.length}
            className="inline-flex items-center gap-2 rounded-md bg-sky-600 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
          >
            <Download className="h-4 w-4" /> Export CSV
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <label className="relative flex-1">
          <span className="sr-only">Search by email</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by email"
            className="w-full rounded-md border border-slate-700 bg-slate-900 py-2 pl-9 pr-3 text-sm text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
          />
        </label>
        <label>
          <span className="sr-only">Filter by status</span>
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value as typeof filter)}
            className="w-full rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white sm:w-auto"
          >
            <option value="active">Active</option>
            <option value="unsubscribed">Unsubscribed</option>
            <option value="all">All</option>
          </select>
        </label>
      </div>

      {error && <p className="rounded-md border border-rose-800 bg-rose-950/50 p-3 text-sm text-rose-200">{error}</p>}

      <div className="overflow-x-auto rounded-lg border border-slate-800">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-slate-900 text-xs uppercase tracking-wide text-slate-400">
            <tr>
              <th className="px-4 py-3 font-semibold">Email</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold">Source</th>
              <th className="px-4 py-3 font-semibold">Subscribed</th>
              <th className="px-4 py-3 font-semibold">Welcome email</th>
              <th className="px-4 py-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {loading && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                  <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                </td>
              </tr>
            )}
            {!loading && !visible.length && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                  No subscribers match this view.
                </td>
              </tr>
            )}
            {!loading &&
              visible.map((r) => (
                <tr key={r.id} className="text-slate-200">
                  <td className="px-4 py-3 font-medium break-all">{r.email}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded px-2 py-0.5 text-xs font-semibold ${
                        r.status === 'active' ? 'bg-emerald-900/60 text-emerald-300' : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {r.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-400">{r.source}</td>
                  <td className="px-4 py-3 whitespace-nowrap text-slate-400">{fmt(r.subscribed_at)}</td>
                  <td className="px-4 py-3 whitespace-nowrap text-slate-400">{r.welcome_email_sent_at ? 'Sent' : 'Not sent'}</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      {r.status === 'active' ? (
                        <button
                          type="button"
                          title="Mark as unsubscribed"
                          aria-label={`Unsubscribe ${r.email}`}
                          disabled={busyId === r.id}
                          onClick={() => setStatus(r, 'unsubscribed')}
                          className="rounded p-2 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-50"
                        >
                          <UserMinus className="h-4 w-4" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          title="Reactivate"
                          aria-label={`Reactivate ${r.email}`}
                          disabled={busyId === r.id}
                          onClick={() => setStatus(r, 'active')}
                          className="rounded p-2 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-50"
                        >
                          <UserPlus className="h-4 w-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        title="Delete permanently"
                        aria-label={`Delete ${r.email}`}
                        disabled={busyId === r.id}
                        onClick={() => remove(r)}
                        className="rounded p-2 text-slate-400 hover:bg-rose-950 hover:text-rose-300 disabled:opacity-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
