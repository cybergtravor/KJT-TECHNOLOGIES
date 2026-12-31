/**
 * =====================================================================
 * KJT DOCUMENT CENTRE — PDF generator (@react-pdf/renderer)
 * =====================================================================
 * Produces a real, vector PDF file in the browser (no server needed):
 *   - official KJT logo and letterhead from the Business profile,
 *   - 5 templates: modern, minimalist, financial, agreement, technical,
 *   - automatic page breaks, repeated footer with "Page x of y",
 *   - DRAFT / CANCELLED watermark until a document is issued.
 *
 * This module is large, so it is only ever loaded with import() when a
 * PDF is requested (see renderDocumentPdf below).
 * =====================================================================
 */
import React from 'react';
import { Document, Font, Image, Page, StyleSheet, Text, View, pdf } from '@react-pdf/renderer';
import {
  type CompanyProfile,
  type RenderableDocument,
  dateLabels,
  formatDocDate,
  formatMoney,
  paymentMethodLabel,
  watermarkFor,
} from '../model';

let fontsReady = false;
function registerFonts() {
  if (fontsReady) return;
  const base = typeof window !== 'undefined' ? window.location.origin : '';
  // Manrope is the brand typeface (Brand Usage Guide v1.0), SIL Open Font License — public/fonts/OFL-Manrope.txt.
  Font.register({
    family: 'Manrope',
    fonts: [
      { src: `${base}/fonts/Manrope-400.woff`, fontWeight: 400 },
      { src: `${base}/fonts/Manrope-600.woff`, fontWeight: 600 },
      { src: `${base}/fonts/Manrope-700.woff`, fontWeight: 700 },
      { src: `${base}/fonts/Manrope-800.woff`, fontWeight: 800 },
    ],
  });
  // Never split words with hyphens (product names, numbers, emails).
  Font.registerHyphenationCallback((word) => [word]);
  fontsReady = true;
}

const absolute = (url?: string | null) => {
  if (!url) return null;
  if (/^https?:\/\//.test(url)) return url;
  if (typeof window === 'undefined') return null;
  return `${window.location.origin}${url.startsWith('/') ? '' : '/'}${url}`;
};

const INK = '#303846'; // brand charcoal
const MUTED = '#5b6676';
const LINE = '#e3e8ef';
const SOFT = '#f5f7fa';

const s = StyleSheet.create({
  page: { fontFamily: 'Manrope', fontSize: 9.5, color: INK, paddingTop: 36, paddingBottom: 64, paddingHorizontal: 42, lineHeight: 1.45 },
  row: { flexDirection: 'row' },
  between: { flexDirection: 'row', justifyContent: 'space-between' },
  small: { fontSize: 8, color: MUTED },
  label: { fontSize: 7.5, color: MUTED, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 3, fontWeight: 600 },
  h1: { fontSize: 20, fontWeight: 800, letterSpacing: 0.2, lineHeight: 1.25 },
  h2: { fontSize: 11.5, fontWeight: 700, marginBottom: 5 },
  para: { marginBottom: 6 },
  footer: { position: 'absolute', bottom: 26, left: 42, right: 42, flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 0.6, borderTopColor: LINE, paddingTop: 7, fontSize: 7.5, color: MUTED },
  watermark: { position: 'absolute', top: 330, left: 0, right: 0, textAlign: 'center', fontSize: 54, fontWeight: 700, color: '#d64545', opacity: 0.07, transform: 'rotate(-28deg)' },
  th: { fontSize: 7.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.6 },
  td: { paddingVertical: 6, paddingHorizontal: 6 },
});

interface Props {
  doc: RenderableDocument;
  company: CompanyProfile;
}

/** Splits a text area into paragraphs and "- " bullet lists. */
const RichText: React.FC<{ text?: string | null }> = ({ text }) => {
  if (!text || !text.trim()) return null;
  const blocks = text.replace(/\r/g, '').split(/\n{2,}/);
  return (
    <View>
      {blocks.map((b, i) => {
        const lines = b.split('\n');
        if (lines.every((l) => /^\s*[-•*]\s+/.test(l))) {
          return (
            <View key={i} style={{ marginBottom: 6 }}>
              {lines.map((l, j) => (
                <View key={j} style={[s.row, { marginBottom: 2 }]} wrap={false}>
                  <Text style={{ width: 10 }}>•</Text>
                  <Text style={{ flex: 1 }}>{l.replace(/^\s*[-•*]\s+/, '')}</Text>
                </View>
              ))}
            </View>
          );
        }
        return (
          <Text key={i} style={s.para}>
            {b}
          </Text>
        );
      })}
    </View>
  );
};

const Letterhead: React.FC<Props & { brand: string; accent: string }> = ({ doc, company, brand, accent }) => {
  const dark = doc.template === 'modern';
  // The official logo (default) is swapped for its colour-on-dark version on the navy band,
  // as the brand guide requires; a custom uploaded logo keeps a white tile behind it instead.
  const official = !company.logo_url || /\/images\/branding\/kjt-logo(-horizontal)?\.(png|svg)$/.test(company.logo_url);
  const logo = official ? absolute(dark ? '/images/branding/kjt-logo-on-dark.png' : '/images/branding/kjt-logo.png') : absolute(company.logo_url);
  const contacts = [company.address, company.phone, company.email, company.website].filter(Boolean) as string[];
  const ids = [
    company.registration_number ? `Reg. No: ${company.registration_number}` : null,
    company.tax_number ? `TIN: ${company.tax_number}` : null,
  ].filter(Boolean) as string[];

  const identity = (
    <View style={{ maxWidth: 270 }}>
      {logo ? (
        // Official horizontal logo: 8.5:1 artwork at 178 pt wide (above the 30 mm minimum).
        <Image src={logo} style={official ? { width: 178, height: 21 } : { width: 150, height: 53, objectFit: 'contain', objectPosition: 'left' }} />
      ) : (
        <Text style={{ fontSize: 16, fontWeight: 700, color: dark ? '#fff' : brand }}>{company.company_name}</Text>
      )}
      {company.tagline && (
        <Text style={{ fontSize: 7, letterSpacing: 1.4, color: dark && (official || !logo) ? '#ffffff' : INK, fontWeight: 600, marginTop: official ? 7 : 4 }}>{company.tagline}</Text>
      )}
    </View>
  );
  const contactBlock = (
    <View style={{ alignItems: 'flex-end', maxWidth: 220 }}>
      <Text style={{ fontSize: 9, fontWeight: 700, color: dark ? '#fff' : brand, marginBottom: 2 }}>{company.company_name}</Text>
      {contacts.map((c) => (
        <Text key={c} style={{ fontSize: 7.5, color: dark ? '#d5deeb' : MUTED, textAlign: 'right' }}>
          {c}
        </Text>
      ))}
      {ids.map((c) => (
        <Text key={c} style={{ fontSize: 7.5, color: dark ? '#d5deeb' : MUTED, textAlign: 'right' }}>
          {c}
        </Text>
      ))}
    </View>
  );

  if (dark) {
    // Modern: full-bleed deep-navy band with the colour-on-dark logo.
    return (
      <View style={{ marginTop: -36, marginHorizontal: -42, marginBottom: 22, backgroundColor: brand, paddingHorizontal: 42, paddingTop: 26, paddingBottom: 20 }}>
        <View style={s.between}>
          {official ? identity : <View style={{ backgroundColor: '#fff', borderRadius: 4, padding: 8 }}>{identity}</View>}
          {contactBlock}
        </View>
        <View style={{ height: 3, backgroundColor: accent, marginTop: 18, width: 64 }} />
      </View>
    );
  }
  return (
    <View style={{ marginBottom: 20 }}>
      <View style={s.between}>
        {identity}
        {contactBlock}
      </View>
      <View style={{ height: doc.template === 'minimalist' ? 0.6 : 2, backgroundColor: doc.template === 'minimalist' ? LINE : accent, marginTop: 14 }} />
    </View>
  );
};

const TitleBlock: React.FC<Props & { brand: string }> = ({ doc, brand }) => {
  const labels = dateLabels(doc.type_code);
  const rows: Array<[string, string]> = [
    ['Number', doc.number],
    ['Date', formatDocDate(doc.issue_date)],
  ];
  if (labels.due && doc.due_date) rows.push([labels.due, formatDocDate(doc.due_date)]);
  if (labels.valid && doc.valid_until) rows.push([labels.valid, formatDocDate(doc.valid_until)]);
  const ref = doc.meta?.invoice_number as string | undefined;
  if (doc.type_code === 'receipt' && ref) rows.push(['For invoice', ref]);
  if (doc.client.reference) rows.push(['Client ref.', doc.client.reference]);

  const c = doc.client;
  const clientLines = [c.contact_person && c.name !== c.contact_person ? `Attn: ${c.contact_person}` : null, c.address, [c.city, c.country].filter(Boolean).join(', '), c.phone, c.email, c.tax_number ? `TIN: ${c.tax_number}` : null].filter(Boolean) as string[];
  const billLabel = doc.type_code === 'receipt' ? 'Received from' : doc.type_code === 'purchase_order' ? 'Supplier' : doc.is_financial ? 'Bill to' : 'Prepared for';

  return (
    <View style={{ marginBottom: 18 }}>
      <View style={[s.between, { alignItems: 'flex-end', marginBottom: 14 }]}>
        <View style={{ flex: 1, paddingRight: 16 }}>
          <Text style={[s.h1, { color: brand }]}>{doc.type_label.toUpperCase()}</Text>
          {doc.title && doc.title.toLowerCase() !== doc.type_label.toLowerCase() && (
            <Text style={{ fontSize: 11, color: MUTED, marginTop: 4, lineHeight: 1.35 }}>{doc.title}</Text>
          )}
        </View>
        <View style={{ minWidth: 190 }}>
          {rows.map(([k, v]) => (
            <View key={k} style={[s.between, { marginBottom: 1.5 }]}>
              <Text style={{ fontSize: 8, color: MUTED, marginRight: 12 }}>{k}</Text>
              <Text style={{ fontSize: 8.5, fontWeight: 600 }}>{v}</Text>
            </View>
          ))}
        </View>
      </View>
      {c.name && (
        <View style={{ backgroundColor: SOFT, borderRadius: 4, padding: 10, borderLeftWidth: 2.5, borderLeftColor: brand }}>
          <Text style={s.label}>{billLabel}</Text>
          <Text style={{ fontSize: 10.5, fontWeight: 700 }}>{c.name}</Text>
          {clientLines.map((l) => (
            <Text key={l} style={{ fontSize: 8.5, color: MUTED }}>
              {l}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
};

const ItemsTable: React.FC<Props & { brand: string }> = ({ doc, brand }) => {
  const cur = doc.currency;
  return (
    <View style={{ marginBottom: 12 }}>
      <View style={[s.row, { backgroundColor: brand, color: '#fff', borderTopLeftRadius: 3, borderTopRightRadius: 3 }]} fixed={false}>
        <Text style={[s.th, s.td, { width: 22 }]}>#</Text>
        <Text style={[s.th, s.td, { flex: 1 }]}>Description</Text>
        <Text style={[s.th, s.td, { width: 52, textAlign: 'right' }]}>Qty</Text>
        <Text style={[s.th, s.td, { width: 88, textAlign: 'right' }]}>Unit price</Text>
        <Text style={[s.th, s.td, { width: 96, textAlign: 'right' }]}>Amount</Text>
      </View>
      {doc.items.map((it, i) => (
        <View key={i} style={[s.row, { borderBottomWidth: 0.6, borderBottomColor: LINE, backgroundColor: i % 2 ? '#fbfcfe' : '#fff' }]} wrap={false}>
          <Text style={[s.td, { width: 22, color: MUTED }]}>{i + 1}</Text>
          <View style={[s.td, { flex: 1 }]}>
            <Text style={{ fontWeight: 600 }}>{it.description}</Text>
            {it.details ? <Text style={{ fontSize: 8, color: MUTED, marginTop: 1 }}>{it.details}</Text> : null}
          </View>
          <Text style={[s.td, { width: 52, textAlign: 'right' }]}>
            {Number(it.quantity).toLocaleString('en-GB', { maximumFractionDigits: 2 })}
            {it.unit ? ` ${it.unit}` : ''}
          </Text>
          <Text style={[s.td, { width: 88, textAlign: 'right' }]}>{formatMoney(Number(it.unit_price), cur).replace(`${cur} `, '')}</Text>
          <Text style={[s.td, { width: 96, textAlign: 'right', fontWeight: 600 }]}>{formatMoney(Number(it.line_total ?? 0), cur).replace(`${cur} `, '')}</Text>
        </View>
      ))}
      {doc.items.length === 0 && (
        <Text style={[s.td, { color: MUTED, borderBottomWidth: 0.6, borderBottomColor: LINE }]}>No items.</Text>
      )}
    </View>
  );
};

const Totals: React.FC<Props & { brand: string; accent: string }> = ({ doc, brand }) => {
  const cur = doc.currency;
  const line = (k: string, v: string, strong = false, color?: string) => (
    <View key={k} style={[s.between, { paddingVertical: 3 }]}>
      <Text style={{ color: strong ? INK : MUTED, fontWeight: strong ? 700 : 400 }}>{k}</Text>
      <Text style={{ fontWeight: strong ? 700 : 600, color }}>{v}</Text>
    </View>
  );
  const isReceipt = doc.type_code === 'receipt';
  const balanceAfter = doc.meta?.balance_after as number | string | undefined;
  return (
    <View style={[s.row, { justifyContent: 'flex-end', marginBottom: 16 }]} wrap={false}>
      <View style={{ width: 240 }}>
        {!isReceipt && line('Subtotal', formatMoney(doc.subtotal, cur))}
        {!isReceipt && doc.discount_total > 0 &&
          line(doc.discount_type === 'percent' ? `Discount (${doc.discount_value}%)` : 'Discount', `- ${formatMoney(doc.discount_total, cur)}`)}
        {!isReceipt && doc.tax_enabled && line(`${doc.tax_label || 'Tax'} (${doc.tax_rate}%)`, formatMoney(doc.tax_total, cur))}
        <View style={[s.between, { backgroundColor: brand, color: '#fff', padding: 8, borderRadius: 3, marginTop: 4 }]}>
          <Text style={{ fontWeight: 700 }}>{isReceipt ? 'Amount received' : 'Total'}</Text>
          <Text style={{ fontWeight: 700, fontSize: 11 }}>{formatMoney(doc.total, cur)}</Text>
        </View>
        {doc.accepts_payments && doc.amount_paid > 0 && line('Paid to date', formatMoney(doc.amount_paid, cur))}
        {doc.accepts_payments && doc.amount_paid > 0 && line('Balance due', formatMoney(doc.balance, cur), true, doc.balance > 0 ? '#b42318' : '#067647')}
        {isReceipt && balanceAfter !== undefined && line('Balance remaining on invoice', formatMoney(Number(balanceAfter), cur))}
      </View>
    </View>
  );
};

const Sections: React.FC<Props & { brand: string; numbered: boolean }> = ({ doc, brand, numbered }) => (
  <View>
    {doc.sections
      .filter((x) => x.heading.trim() || x.content.trim())
      .map((sec, i) => (
        <View key={i} style={{ marginBottom: 10 }}>
          {sec.heading.trim() && (
            <View wrap={false} minPresenceAhead={40}>
              <Text style={[s.h2, { color: brand }]}>
                {numbered ? `${i + 1}. ` : ''}
                {sec.heading}
              </Text>
            </View>
          )}
          <RichText text={sec.content} />
        </View>
      ))}
  </View>
);

const Signatures: React.FC<Props> = ({ doc, company }) => {
  // Fixed-width signature panels with labelled lines (no underscore filler).
  const line = (label: string, value?: string | null) => (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', marginTop: 7 }}>
      <Text style={{ width: 34, fontSize: 7.5, color: MUTED }}>{label}</Text>
      <View style={{ flex: 1, borderBottomWidth: 0.5, borderBottomColor: LINE, paddingBottom: 1.5 }}>
        <Text style={{ fontSize: 8.5, fontWeight: value ? 600 : 400 }}>{value || ' '}</Text>
      </View>
    </View>
  );
  const box = (title: string, name?: string | null, role?: string | null) => (
    <View style={{ width: 220, marginRight: 32 }}>
      <Text style={s.label}>{title}</Text>
      <View style={{ height: 36, borderBottomWidth: 0.8, borderBottomColor: INK }} />
      <Text style={{ fontSize: 7.5, color: MUTED, marginTop: 2 }}>Signature{doc.is_financial ? ' and stamp' : ''}</Text>
      {line('Name', name)}
      {line('Title', role)}
      {line('Date', null)}
    </View>
  );
  const twoParties = doc.template === 'agreement' || ['service_agreement', 'maintenance_agreement', 'nda', 'completion_certificate', 'handover_certificate', 'delivery_note', 'job_card'].includes(doc.type_code);
  return (
    <View style={[s.row, { marginTop: 18 }]} wrap={false}>
      {box(`For ${company.company_name}`, doc.signatory_name || company.signatory_name, doc.signatory_title || company.signatory_title)}
      {twoParties && box(`For ${doc.client.name || 'the client'}`, doc.client.contact_person || null, null)}
    </View>
  );
};

const PaymentDetails: React.FC<Props> = ({ doc, company }) => {
  if (!['invoice', 'tax_invoice', 'proforma_invoice', 'quotation', 'debit_note', 'statement'].includes(doc.type_code)) return null;
  if (!company.bank_details && !company.mobile_money_details) return null;
  return (
    <View style={[s.row, { marginBottom: 12 }]} wrap={false}>
      {company.bank_details && (
        <View style={{ flex: 1, marginRight: 12 }}>
          <Text style={s.label}>Bank details</Text>
          <Text style={{ fontSize: 8.5 }}>{company.bank_details}</Text>
        </View>
      )}
      {company.mobile_money_details && (
        <View style={{ flex: 1 }}>
          <Text style={s.label}>Mobile money</Text>
          <Text style={{ fontSize: 8.5 }}>{company.mobile_money_details}</Text>
        </View>
      )}
    </View>
  );
};

export const DocumentPdf: React.FC<Props> = ({ doc, company }) => {
  const brand = company.brand_color || '#071B3D';
  const accent = company.accent_color || '#0756A8';
  const mark = watermarkFor(doc.status);
  const technical = doc.template === 'technical';
  const numbered = technical || doc.template === 'agreement';
  const showSignatures = !doc.is_financial || ['delivery_note', 'purchase_order', 'receipt', 'payment_acknowledgement'].includes(doc.type_code);

  return (
    <Document title={`${doc.type_label} ${doc.number}`} author={company.company_name} creator="KJT Document Centre" producer="KJT Document Centre" subject={doc.title || doc.type_label}>
      <Page size="A4" style={s.page}>
        <Letterhead doc={doc} company={company} brand={brand} accent={accent} />
        <TitleBlock doc={doc} company={company} brand={brand} />

        {technical && (
          <View style={{ borderWidth: 0.6, borderColor: LINE, borderRadius: 3, marginBottom: 14 }} wrap={false}>
            {[
              ['Document', `${doc.type_label} · ${doc.number}`],
              ['Prepared for', doc.client.name || '—'],
              ['Prepared by', doc.signatory_name || company.signatory_name || company.company_name],
              ['Status', doc.status === 'draft' ? 'Draft' : 'Final'],
            ].map(([k, v], i) => (
              <View key={k} style={[s.row, { borderTopWidth: i ? 0.6 : 0, borderTopColor: LINE }]}>
                <Text style={{ width: 110, padding: 5, backgroundColor: SOFT, fontSize: 8, color: MUTED }}>{k}</Text>
                <Text style={{ flex: 1, padding: 5, fontSize: 8.5 }}>{v}</Text>
              </View>
            ))}
          </View>
        )}

        {doc.introduction ? (
          <View style={{ marginBottom: 10 }}>
            <RichText text={doc.introduction} />
          </View>
        ) : null}

        {doc.is_financial && (
          <>
            <ItemsTable doc={doc} company={company} brand={brand} />
            <Totals doc={doc} company={company} brand={brand} accent={accent} />
          </>
        )}

        {doc.type_code === 'receipt' && doc.meta?.method ? (
          <Text style={[s.small, { marginBottom: 10 }]}>
            Payment method: {paymentMethodLabel(String(doc.meta.method))}
            {doc.meta.reference ? ` · Reference: ${String(doc.meta.reference)}` : ''}
          </Text>
        ) : null}

        {doc.sections.length > 0 && <Sections doc={doc} company={company} brand={brand} numbered={numbered} />}

        <PaymentDetails doc={doc} company={company} />

        {doc.notes ? (
          <View style={{ marginBottom: 10 }} wrap={false}>
            <Text style={s.label}>Notes</Text>
            <RichText text={doc.notes} />
          </View>
        ) : null}
        {doc.terms ? (
          <View style={{ marginBottom: 10 }}>
            <Text style={s.label}>Terms and conditions</Text>
            <RichText text={doc.terms} />
          </View>
        ) : null}

        {showSignatures && <Signatures doc={doc} company={company} />}

        <View style={s.footer} fixed>
          <Text style={{ maxWidth: 360 }}>
            {company.footer_text || `${company.company_name}${company.tagline ? ` — ${company.tagline}` : ''}`}
          </Text>
        </View>
        {/* Drawn last so it sits above shaded panels; very light so text stays readable. */}
        {mark && <Text style={s.watermark} fixed>{mark}</Text>}
        {/* Page numbers: react-pdf (v4) silently drops render-prop text that has
            a line height (inherited from the Page or set directly). lineHeight 0
            resets it to the font's natural height, which keeps the text. */}
        <Text
          fixed
          style={{ position: 'absolute', bottom: 27.5, left: 300, right: 42, paddingTop: 7, fontSize: 7.5, lineHeight: 0, color: MUTED, textAlign: 'right' }}
          render={({ pageNumber, totalPages }) => `${doc.number} · Page ${pageNumber} of ${totalPages}`}
        />
      </Page>
    </Document>
  );
};

/** Builds the PDF file. Resolves to a Blob only once the file really exists. */
export async function renderDocumentPdf(doc: RenderableDocument, company: CompanyProfile): Promise<Blob> {
  registerFonts();
  const blob = await pdf(<DocumentPdf doc={doc} company={company} />).toBlob();
  if (!blob || blob.size < 500) throw new Error('The PDF could not be generated.');
  return blob;
}

export function pdfFileName(doc: RenderableDocument): string {
  const client = (doc.client.name || '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
  return `${doc.number}${client ? `_${client}` : ''}.pdf`;
}
