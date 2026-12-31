/**
 * =====================================================================
 * PUBLIC — SHARED DOCUMENT (/d/:token)
 * =====================================================================
 * Clients open a document sent by KJT through a secure link. The token is
 * checked by the database function public.get_shared_document(), which
 * returns nothing for unknown, expired or revoked links and records the
 * view. The page is never indexed by search engines.
 * =====================================================================
 */
import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Download, FileWarning, Loader2, ShieldCheck } from 'lucide-react';
import { SEOHead } from '../components/common/SEOHead';
import { BrandLogo } from '../components/common/BrandLogo';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { type CompanyProfile, type RenderableDocument, STATUS_META, formatDocDate, formatMoney } from '../documents/model';

interface Shared {
  document: RenderableDocument;
  company: CompanyProfile;
  expires_at: string;
}

export const SharedDocumentPage: React.FC = () => {
  const { token = '' } = useParams();
  const [data, setData] = useState<Shared | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'invalid' | 'error'>('loading');
  const [pdfUrl, setPdfUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [pdfError, setPdfError] = useState('');

  useEffect(() => {
    if (!isSupabaseConfigured() || !supabase) {
      setState('error');
      return;
    }
    supabase.rpc('get_shared_document', { p_token: token }).then(({ data: d, error }) => {
      if (error) return setState('error');
      if (!d) return setState('invalid');
      setData(d as Shared);
      setState('ok');
    });
  }, [token]);

  useEffect(() => {
    if (!data) return;
    let url = '';
    import('../documents/pdf/DocumentPdf')
      .then(({ renderDocumentPdf }) => renderDocumentPdf({ ...data.document, items: data.document.items || [], sections: data.document.sections || [] }, data.company))
      .then((blob) => {
        url = URL.createObjectURL(blob);
        setPdfUrl(url);
      })
      .catch((e) => setPdfError(e.message || 'The PDF could not be generated.'));
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [data]);

  const download = async () => {
    if (!pdfUrl || !data) return;
    setBusy(true);
    const { pdfFileName } = await import('../documents/pdf/DocumentPdf');
    const a = document.createElement('a');
    a.href = pdfUrl;
    a.download = pdfFileName(data.document);
    document.body.appendChild(a);
    a.click();
    a.remove();
    setBusy(false);
  };

  const d = data?.document;
  return (
    <div className="min-h-screen bg-surface-muted">
      <SEOHead title={d ? `${d.type_label} ${d.number}` : 'Shared document'} description="A document shared securely by KJT TECHNOLOGIES." noIndex />
      <header className="border-b border-line bg-white">
        <div className="container-page flex h-16 items-center justify-between">
          <BrandLogo size="sm" />
          <span className="flex items-center gap-1.5 text-[13px] text-ink-subtle">
            <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" /> Secure document link
          </span>
        </div>
      </header>
      <main className="container-page py-8">
        {state === 'loading' && (
          <p role="status" className="flex items-center gap-2 py-20 text-sm text-ink-muted">
            <Loader2 className="h-4 w-4 animate-spin text-brand-600" /> Opening document…
          </p>
        )}
        {(state === 'invalid' || state === 'error') && (
          <div className="mx-auto max-w-lg rounded-lg border border-line bg-white p-8 text-center">
            <FileWarning className="mx-auto h-10 w-10 text-amber-600" aria-hidden="true" />
            <h1 className="mt-3 text-xl font-semibold text-navy-900">{state === 'invalid' ? 'This link is not available' : 'The document could not be loaded'}</h1>
            <p className="mt-2 text-sm text-ink-muted">
              {state === 'invalid'
                ? 'The link may have expired or been withdrawn. Please contact KJT TECHNOLOGIES for a new link.'
                : 'Please check your connection and try again later.'}
            </p>
          </div>
        )}
        {state === 'ok' && d && data && (
          <div className="grid gap-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
            <aside className="space-y-4">
              <div className="rounded-lg border border-line bg-white p-5">
                <p className="eyebrow">{d.type_label}</p>
                <h1 className="mt-1 font-mono text-lg font-semibold text-navy-900">{d.number}</h1>
                {d.title && <p className="mt-1 text-sm text-ink-muted">{d.title}</p>}
                <dl className="mt-4 space-y-2 text-sm">
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink-subtle">Date</dt>
                    <dd>{formatDocDate(d.issue_date)}</dd>
                  </div>
                  {d.due_date && (
                    <div className="flex justify-between gap-3">
                      <dt className="text-ink-subtle">Due</dt>
                      <dd>{formatDocDate(d.due_date)}</dd>
                    </div>
                  )}
                  {d.valid_until && (
                    <div className="flex justify-between gap-3">
                      <dt className="text-ink-subtle">Valid until</dt>
                      <dd>{formatDocDate(d.valid_until)}</dd>
                    </div>
                  )}
                  {d.client?.name && (
                    <div className="flex justify-between gap-3">
                      <dt className="text-ink-subtle">For</dt>
                      <dd className="text-right">{d.client.name}</dd>
                    </div>
                  )}
                  {d.is_financial && (
                    <div className="flex justify-between gap-3 border-t border-line pt-2 font-semibold text-navy-900">
                      <dt>Total</dt>
                      <dd className="tabular-nums">{formatMoney(Number(d.total), d.currency)}</dd>
                    </div>
                  )}
                  {d.accepts_payments && (
                    <div className="flex justify-between gap-3">
                      <dt className="text-ink-subtle">Balance</dt>
                      <dd className="tabular-nums">{formatMoney(Number(d.balance), d.currency)}</dd>
                    </div>
                  )}
                  {/* Only statuses that mean something to the client (not internal ones such as "viewed"). */}
                  {['partially_paid', 'paid', 'overdue', 'cancelled'].includes(d.status) && (
                    <div className="flex justify-between gap-3">
                      <dt className="text-ink-subtle">Status</dt>
                      <dd className={d.status === 'overdue' || d.status === 'cancelled' ? 'font-semibold text-red-700' : d.status === 'paid' ? 'font-semibold text-emerald-700' : undefined}>{STATUS_META[d.status]?.label}</dd>
                    </div>
                  )}
                </dl>
                <button
                  type="button"
                  onClick={download}
                  disabled={!pdfUrl || busy}
                  className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-md bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
                >
                  {pdfUrl ? <Download className="h-4 w-4" /> : <Loader2 className="h-4 w-4 animate-spin" />}
                  {pdfUrl ? 'Download PDF' : 'Preparing PDF…'}
                </button>
                {pdfError && <p className="mt-2 text-[13px] text-red-700">{pdfError}</p>}
              </div>
              <p className="px-1 text-[13px] text-ink-subtle">
                This link expires on {formatDocDate(data.expires_at)}. Questions? Contact {data.company.company_name}
                {data.company.email ? ` at ${data.company.email}` : ''}
                {data.company.phone ? ` or ${data.company.phone}` : ''}.
              </p>
            </aside>
            <section aria-label="Document" className="min-w-0 overflow-hidden rounded-lg border border-line bg-white">
              {pdfUrl ? (
                <>
                  <iframe title={`${d.type_label} ${d.number}`} src={`${pdfUrl}#view=FitH`} className="hidden h-[85vh] w-full md:block" />
                  <div className="p-6 md:hidden">
                    <a href={pdfUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand-700 underline">
                      Open the document
                    </a>
                  </div>
                </>
              ) : (
                <p role="status" className="flex items-center gap-2 p-10 text-sm text-ink-muted">
                  <Loader2 className="h-4 w-4 animate-spin text-brand-600" /> Rendering document…
                </p>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
};

export default SharedDocumentPage;
