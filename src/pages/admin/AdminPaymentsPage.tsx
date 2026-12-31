/**
 * ADMIN — PAYMENTS & RECEIPTS. Every payment recorded against invoices,
 * with its receipt, filterable by date. Payments are recorded from the
 * invoice itself (Document centre) so they are always linked correctly.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Wallet } from 'lucide-react';
import { Alert, Badge, Btn, Card, EmptyState, Field, PageHeader, SkeletonRows, StatTile, Toggle, fmtDate, inputClass } from '../../admin/ui';
import { type Payment, listPayments } from '../../admin/lib/documents';
import { formatMoney, paymentMethodLabel } from '../../documents/model';

const monthStart = () => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().slice(0, 10);
};

export const AdminPaymentsPage: React.FC = () => {
  const [from, setFrom] = useState(monthStart());
  const [to, setTo] = useState('');
  const [voided, setVoided] = useState(false);
  const [rows, setRows] = useState<Payment[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setRows(null);
    listPayments({ from: from || undefined, to: to || undefined, includeVoided: voided })
      .then(setRows)
      .catch((e) => {
        setRows([]);
        setError(e.message);
      });
  }, [from, to, voided]);

  const totals = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of rows || []) if (!p.voided_at) m.set(p.currency, (m.get(p.currency) || 0) + Number(p.amount));
    return [...m.entries()];
  }, [rows]);

  const exportCsv = () => {
    const header = ['Date', 'Invoice', 'Client', 'Amount', 'Currency', 'Method', 'Reference', 'Receipt', 'Recorded by', 'Voided'];
    const lines = (rows || []).map((p) => [p.paid_on, p.document?.number || '', p.document?.client_snapshot?.name || '', p.amount, p.currency, paymentMethodLabel(p.method), p.reference || '', p.receipt?.number || '', p.recorded_by_name || '', p.voided_at ? 'yes' : '']);
    const csv = [header, ...lines].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([`\ufeff${csv}`], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `kjt-payments-${from || 'all'}${to ? `_to_${to}` : ''}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <PageHeader
        title="Payments & receipts"
        description="Record payments from the invoice in the Document centre; a numbered receipt is issued automatically."
        breadcrumbs={[{ label: 'Dashboard', to: '/admin/dashboard' }, { label: 'Payments & receipts' }]}
        actions={
          <Btn icon={<Download className="h-4 w-4" />} disabled={!rows?.length} onClick={exportCsv}>
            Export CSV
          </Btn>
        }
      />
      {error && <Alert className="mb-4">{error}</Alert>}
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        {totals.length === 0 ? (
          <StatTile label="Received in period" value={formatMoney(0, 'UGX')} icon={<Wallet className="h-4 w-4" />} />
        ) : (
          totals.map(([c, v]) => <StatTile key={c} label={`Received in period (${c})`} value={formatMoney(v, c)} icon={<Wallet className="h-4 w-4" />} />)
        )}
        <StatTile label="Payments" value={(rows || []).filter((p) => !p.voided_at).length} />
      </div>
      <Card bodyClassName="p-0">
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-end">
          <Field label="From" htmlFor="pay-from">
            <input id="pay-from" type="date" className={inputClass} value={from} onChange={(e) => setFrom(e.target.value)} />
          </Field>
          <Field label="To" htmlFor="pay-to">
            <input id="pay-to" type="date" className={inputClass} value={to} onChange={(e) => setTo(e.target.value)} />
          </Field>
          <div className="sm:ml-auto sm:w-64">
            <Toggle checked={voided} onChange={setVoided} label="Show voided payments" />
          </div>
        </div>
        {rows === null ? (
          <SkeletonRows rows={5} />
        ) : rows.length === 0 ? (
          <EmptyState icon={<Wallet className="h-6 w-6" />} title="No payments in this period">
            Open an issued invoice in the Document centre and choose “Record payment”.
          </EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-surface-muted text-xs uppercase tracking-wider text-ink-subtle">
                <tr>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold">Invoice</th>
                  <th className="px-4 py-3 font-semibold">Client</th>
                  <th className="px-4 py-3 font-semibold">Method</th>
                  <th className="px-4 py-3 text-right font-semibold">Amount</th>
                  <th className="px-4 py-3 font-semibold">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((p) => (
                  <tr key={p.id} className={p.voided_at ? 'opacity-60' : undefined}>
                    <td className="whitespace-nowrap px-4 py-3">{fmtDate(p.paid_on)}</td>
                    <td className="px-4 py-3">
                      {p.document && (
                        <Link to={`/admin/documents/${p.document.id}`} className="font-mono text-[13px] text-brand-700 hover:underline">
                          {p.document.number}
                        </Link>
                      )}
                    </td>
                    <td className="px-4 py-3">{p.document?.client_snapshot?.name || '—'}</td>
                    <td className="px-4 py-3 text-ink-muted">
                      {paymentMethodLabel(p.method)}
                      {p.reference ? ` · ${p.reference}` : ''}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums">
                      {formatMoney(Number(p.amount), p.currency)} {p.voided_at && <Badge tone="red">Voided</Badge>}
                    </td>
                    <td className="px-4 py-3">
                      {p.receipt ? (
                        <Link to={`/admin/documents/${p.receipt.id}`} className="font-mono text-[13px] text-brand-700 hover:underline">
                          {p.receipt.number}
                        </Link>
                      ) : (
                        <span className="text-ink-subtle">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
};

export default AdminPaymentsPage;
