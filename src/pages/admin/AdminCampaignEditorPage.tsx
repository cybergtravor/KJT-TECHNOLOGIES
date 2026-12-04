/**
 * =====================================================================
 * ADMIN — NEWSLETTER CAMPAIGN EDITOR
 * =====================================================================
 * Write a newsletter, preview it, send a test, then send it to every
 * active subscriber. Sending happens on the server; this page only shows
 * what the email provider actually confirmed.
 * =====================================================================
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Eye, Save, Send, Trash2, X } from 'lucide-react';
import { Alert, Badge, Btn, Card, Field, PageHeader, Spinner, fmtDate, inputClass } from '../../admin/ui';
import { useConfirm, useNavigationGuard, useToast, useUnsavedChanges } from '../../admin/ui/feedback';
import { useAdminSession } from '../../admin/session';
import { RichTextEditor } from '../../components/admin/RichTextEditor';
import { sanitizeArticleHtml } from '../../lib/contentSanitizer';
import {
  CAMPAIGN_STATUS,
  type Campaign,
  campaignApi,
  deleteCampaign,
  getCampaign,
  listFailedDeliveries,
  saveCampaignDraft,
  subscriberStats,
} from '../../admin/lib/newsletter';

type Draft = { subject: string; preheader: string; bodyHtml: string };
const EMPTY: Draft = { subject: '', preheader: '', bodyHtml: '' };

const previewDoc = (d: Draft) =>
  `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
body{margin:0;background:#f1f5f9;font:15px/1.7 Arial,Helvetica,sans-serif;color:#334155}
.w{max-width:600px;margin:24px auto;background:#fff;border:1px solid #e2e8f0;border-radius:8px}
.h{padding:24px 32px;border-bottom:3px solid #1463d6;font:700 18px Arial;color:#0b1f3a}
.b{padding:28px 32px 8px}h1{font:700 24px/1.3 Arial;color:#0b1f3a;margin:0 0 20px}
h2{font:700 20px/1.35 Arial;color:#0b1f3a;margin:28px 0 10px}h3{font:700 17px/1.4 Arial;color:#0b1f3a}
img{max-width:100%;height:auto}a{color:#1463d6}blockquote{border-left:3px solid #1463d6;margin:0 0 16px;padding-left:16px;color:#475569}
.f{padding:18px 32px 24px;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b}
</style></head><body><div class="w"><div class="h">KJT TECHNOLOGIES</div><div class="b"><h1>${(d.subject || 'Subject line').replace(/</g, '&lt;')}</h1>${sanitizeArticleHtml(d.bodyHtml || '<p>Your content…</p>', { allowAnchorIds: false })}</div>
<div class="f">KJT TECHNOLOGIES · Kampala, Uganda<br>You are receiving this email because you subscribed to the KJT TECHNOLOGIES newsletter. <a href="#">Unsubscribe</a>.</div></div></body></html>`;

export const AdminCampaignEditorPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const isNew = !id;
  const navigate = useNavigate();
  const guard = useNavigationGuard();
  const toast = useToast();
  const confirm = useConfirm();
  const session = useAdminSession();

  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [initial, setInitial] = useState(JSON.stringify(EMPTY));
  const [loading, setLoading] = useState(!isNew);
  const [loadError, setLoadError] = useState('');
  const [provider, setProvider] = useState<{ configured: boolean; sender: string | null } | null>(null);
  const [providerError, setProviderError] = useState('');
  const [activeCount, setActiveCount] = useState<number | null>(null);
  const [testEmail, setTestEmail] = useState(session?.email || '');
  const [busy, setBusy] = useState<'' | 'save' | 'test' | 'send' | 'delete'>('');
  const [progress, setProgress] = useState<{ sent: number; failed: number; remaining: number } | null>(null);
  const [failures, setFailures] = useState<Array<{ email: string; error: string }>>([]);
  const [preview, setPreview] = useState(false);
  const [errors, setErrors] = useState<{ subject?: string; body?: string }>({});

  const dirty = JSON.stringify(draft) !== initial;
  const editable = !campaign || campaign.status === 'draft';
  useUnsavedChanges(dirty && editable && !busy, 'campaign-editor');

  const applyCampaign = (c: Campaign) => {
    setCampaign(c);
    const d = { subject: c.subject, preheader: c.preheader, bodyHtml: c.bodyHtml };
    setDraft(d);
    setInitial(JSON.stringify(d));
  };

  const loadCampaign = useCallback(async () => {
    if (isNew) return;
    try {
      const c = await getCampaign(id!);
      if (!c) return setLoadError('This newsletter does not exist.');
      applyCampaign(c);
      if (c.failedCount > 0) setFailures(await listFailedDeliveries(c.id));
    } catch (e: any) {
      setLoadError(e.message);
    } finally {
      setLoading(false);
    }
  }, [id, isNew]);

  useEffect(() => {
    loadCampaign();
  }, [loadCampaign]);
  useEffect(() => {
    campaignApi<{ providerConfigured: boolean; sender: string | null }>({ action: 'status' })
      .then((r) => setProvider({ configured: r.providerConfigured, sender: r.sender }))
      .catch((e) => setProviderError(e.message));
    subscriberStats()
      .then((s) => setActiveCount(s.active))
      .catch(() => undefined);
  }, []);

  const validate = (strict: boolean) => {
    const e: typeof errors = {};
    if (draft.subject.trim().length < 3) e.subject = 'Enter a subject line.';
    if (strict && draft.bodyHtml.replace(/<[^>]+>/g, '').trim().length < 20) e.body = 'Write the newsletter content (at least 20 characters).';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const save = async (quiet = false): Promise<Campaign | null> => {
    if (!validate(false)) return null;
    setBusy('save');
    try {
      const c = await saveCampaignDraft(draft, campaign?.id);
      applyCampaign(c);
      if (!quiet) toast.success('Draft saved');
      if (isNew) navigate(`/admin/newsletter/campaigns/${c.id}`, { replace: true });
      return c;
    } catch (e: any) {
      toast.error('Not saved', e.message);
      return null;
    } finally {
      setBusy('');
    }
  };

  const sendTest = async () => {
    if (!validate(true)) return;
    const c = dirty || !campaign ? await save(true) : campaign;
    if (!c) return;
    setBusy('test');
    try {
      await campaignApi({ action: 'test', campaignId: c.id, email: testEmail });
      toast.success('Test email accepted by the email provider', `Check the inbox of ${testEmail}.`);
      loadCampaign();
    } catch (e: any) {
      toast.error('Test email not sent', e.message);
    } finally {
      setBusy('');
    }
  };

  const sendAll = async () => {
    if (!validate(true)) return;
    const c = dirty || !campaign ? await save(true) : campaign;
    if (!c) return;
    const resuming = c.status === 'sending';
    if (
      !resuming &&
      !(await confirm({
        title: 'Send this newsletter now?',
        message: (
          <>
            “{c.subject}” will be emailed to <strong>{activeCount ?? 'all'} active subscriber{activeCount === 1 ? '' : 's'}</strong>. This cannot be undone.
            {!c.testSentAt && <span className="mt-2 block text-amber-800">You have not sent a test email yet.</span>}
          </>
        ),
        confirmLabel: 'Send newsletter',
        requireText: 'SEND',
      }))
    )
      return;
    setBusy('send');
    try {
      for (let i = 0; i < 500; i++) {
        const r = await campaignApi<{ done: boolean; status: string; sent: number; failed: number; remaining: number }>({ action: 'send', campaignId: c.id });
        setProgress({ sent: r.sent, failed: r.failed, remaining: r.remaining });
        if (r.done) {
          if (r.status === 'sent') toast.success('Newsletter sent', `The email provider accepted all ${r.sent} emails.`);
          else if (r.status === 'partially_sent') toast.error('Newsletter partially sent', `${r.sent} accepted, ${r.failed} failed. See the failures below.`);
          else toast.error('Newsletter not sent', 'The email provider did not accept any of the emails.');
          break;
        }
      }
    } catch (e: any) {
      toast.error('Sending stopped', e.message);
    } finally {
      setBusy('');
      setProgress(null);
      loadCampaign();
    }
  };

  const remove = async () => {
    if (!campaign) return;
    if (!(await confirm({ title: 'Delete this draft?', message: 'The newsletter draft will be deleted permanently.', confirmLabel: 'Delete draft', tone: 'danger' }))) return;
    setBusy('delete');
    try {
      await deleteCampaign(campaign.id);
      toast.success('Draft deleted');
      setInitial(JSON.stringify(draft));
      navigate('/admin/newsletter?tab=campaigns');
    } catch (e: any) {
      toast.error('Not deleted', e.message);
      setBusy('');
    }
  };

  const previewHtml = useMemo(() => (preview ? previewDoc(draft) : ''), [preview, draft]);

  if (loading) return <Spinner label="Loading newsletter…" />;
  if (loadError)
    return (
      <div className="max-w-xl">
        <Alert title="Newsletter unavailable">{loadError}</Alert>
        <Btn className="mt-4" to="/admin/newsletter?tab=campaigns">Back to newsletters</Btn>
      </div>
    );

  const meta = campaign ? CAMPAIGN_STATUS[campaign.status] : null;
  const canSend = Boolean(provider?.configured) && (!campaign || campaign.status === 'draft' || campaign.status === 'sending');

  return (
    <div>
      <PageHeader
        title={isNew ? 'New newsletter' : draft.subject || 'Newsletter'}
        breadcrumbs={[{ label: 'Dashboard', to: '/admin/dashboard' }, { label: 'Newsletter', to: '/admin/newsletter?tab=campaigns' }, { label: isNew ? 'New' : 'Edit' }]}
        actions={<Btn icon={<Eye className="h-4 w-4" />} onClick={() => setPreview(true)}>Preview</Btn>}
      />

      {providerError && <Alert className="mb-4" title="Could not check the email provider">{providerError}</Alert>}
      {provider && !provider.configured && (
        <Alert tone="amber" className="mb-4" title="Sending is not available yet">
          The email provider (Resend) is not configured on the server. You can write and save newsletters now; to send them, add <code>RESEND_API_KEY</code> and <code>RESEND_SENDER_EMAIL</code> to the Vercel environment variables and redeploy.
        </Alert>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          <Card title="Email">
            <fieldset disabled={!editable} className="space-y-5">
              <Field label="Subject line" htmlFor="c-subject" required error={errors.subject} counter={{ value: draft.subject.length, max: 90 }}>
                <input id="c-subject" className={inputClass} value={draft.subject} maxLength={200} onChange={(e) => setDraft((d) => ({ ...d, subject: e.target.value }))} />
              </Field>
              <Field label="Preview text" htmlFor="c-pre" optional help="Shown after the subject in most inboxes." counter={{ value: draft.preheader.length, max: 120 }}>
                <input id="c-pre" className={inputClass} value={draft.preheader} maxLength={200} onChange={(e) => setDraft((d) => ({ ...d, preheader: e.target.value }))} />
              </Field>
              <Field label="Content" required error={errors.body} help="Headings, paragraphs, lists, links and images work best in email.">
                {editable ? (
                  <RichTextEditor value={draft.bodyHtml} onChange={(html) => setDraft((d) => ({ ...d, bodyHtml: html }))} />
                ) : (
                  <div className="article-editorial-body-paper rounded-md border border-line p-4" dangerouslySetInnerHTML={{ __html: sanitizeArticleHtml(draft.bodyHtml, { allowAnchorIds: false }) }} />
                )}
              </Field>
            </fieldset>
          </Card>
          {failures.length > 0 && (
            <Card title="Failed deliveries" description="The email provider did not accept these emails.">
              <ul className="max-h-72 divide-y divide-line overflow-y-auto text-[13px]">
                {failures.map((f) => (
                  <li key={f.email} className="py-2">
                    <span className="font-medium text-navy-900">{f.email}</span>
                    <span className="block text-red-700">{f.error}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card title="Status" className="xl:sticky xl:top-24">
            <div className="space-y-4 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-ink-muted">Status</span>
                {meta ? <Badge tone={meta.tone}>{meta.label}</Badge> : <span className="text-ink-subtle">Not saved yet</span>}
              </div>
              <div className="flex items-center justify-between">
                <span className="text-ink-muted">Active subscribers</span>
                <span className="font-medium tabular-nums text-navy-900">{activeCount ?? '—'}</span>
              </div>
              {campaign && campaign.status !== 'draft' && (
                <dl className="grid grid-cols-2 gap-2 rounded-md bg-slate-50 p-3 text-[13px]">
                  <dt className="text-ink-subtle">Recipients</dt>
                  <dd className="text-right tabular-nums">{campaign.recipientCount}</dd>
                  <dt className="text-ink-subtle">Accepted by provider</dt>
                  <dd className="text-right tabular-nums text-emerald-700">{campaign.sentCount}</dd>
                  <dt className="text-ink-subtle">Failed</dt>
                  <dd className="text-right tabular-nums text-red-700">{campaign.failedCount}</dd>
                  {campaign.completedAt && (
                    <>
                      <dt className="text-ink-subtle">Finished</dt>
                      <dd className="text-right">{fmtDate(campaign.completedAt, true)}</dd>
                    </>
                  )}
                </dl>
              )}
              {campaign?.lastError && campaign.status !== 'sent' && <p className="text-[13px] text-red-700">Last error: {campaign.lastError}</p>}
              {campaign?.testSentAt && (
                <p className="text-[13px] text-ink-subtle">
                  Test sent to {campaign.testSentTo} on {fmtDate(campaign.testSentAt, true)}
                </p>
              )}
              {progress && (
                <div role="status" className="rounded-md border border-brand-100 bg-brand-50 p-3 text-[13px] text-navy-900">
                  Sending… {progress.sent} accepted, {progress.failed} failed, {progress.remaining} remaining. Keep this page open.
                </div>
              )}

              {editable && (
                <div className="flex flex-col gap-2">
                  <Btn icon={<Save className="h-4 w-4" />} loading={busy === 'save'} disabled={Boolean(busy)} onClick={() => save()}>Save draft</Btn>
                  <Btn variant="ghost" onClick={() => guard(() => navigate('/admin/newsletter?tab=campaigns'))}>Back to newsletters</Btn>
                </div>
              )}
            </div>
          </Card>

          {canSend && (
            <Card title="Send">
              <div className="space-y-4">
                {campaign?.status !== 'sending' && (
                  <div>
                    <Field label="Send a test to" htmlFor="c-test">
                      <input id="c-test" type="email" className={inputClass} value={testEmail} onChange={(e) => setTestEmail(e.target.value)} />
                    </Field>
                    <Btn className="mt-2 w-full" loading={busy === 'test'} disabled={Boolean(busy) || !/^\S+@\S+\.\S+$/.test(testEmail)} onClick={sendTest}>
                      Send test email
                    </Btn>
                  </div>
                )}
                <div className="border-t border-line pt-4">
                  <Btn variant="primary" className="w-full" icon={<Send className="h-4 w-4" />} loading={busy === 'send'} disabled={Boolean(busy) || activeCount === 0} onClick={sendAll}>
                    {campaign?.status === 'sending' ? 'Resume sending' : 'Send to all active subscribers'}
                  </Btn>
                  {activeCount === 0 && <p className="mt-2 text-[13px] text-ink-subtle">There are no active subscribers yet.</p>}
                  {provider?.sender && <p className="mt-2 text-[12px] text-ink-subtle">Sent from {provider.sender}</p>}
                </div>
              </div>
            </Card>
          )}

          {campaign?.status === 'draft' && (
            <Card title="Delete">
              <Btn variant="danger" size="sm" icon={<Trash2 className="h-4 w-4" />} loading={busy === 'delete'} disabled={Boolean(busy)} onClick={remove}>Delete draft</Btn>
            </Card>
          )}
        </div>
      </div>

      {preview && (
        <div className="fixed inset-0 z-[70] flex flex-col bg-slate-100" role="dialog" aria-modal="true" aria-label="Email preview">
          <div className="flex items-center justify-between gap-3 bg-navy-900 px-4 py-3 text-white">
            <p className="text-sm"><strong>Email preview</strong> <span className="text-slate-300">— approximate; email clients vary</span></p>
            <Btn size="sm" icon={<X className="h-4 w-4" />} onClick={() => setPreview(false)}>Close preview</Btn>
          </div>
          <iframe title="Email preview" sandbox="" srcDoc={previewHtml} className="w-full flex-1 border-0 bg-slate-100" />
        </div>
      )}
    </div>
  );
};
