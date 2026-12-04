/**
 * FAQ — questions are managed in the CMS (Admin → Website content → FAQs).
 * Until any are added there, the built-in list in src/data/faqData.ts is shown.
 */
import React, { useMemo, useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { useSiteContent } from '../lib/siteContent';
import { PageHeader } from '../components/common/PageHeader';
import { Button } from '../components/common/Button';
import { CTASection } from '../components/home/CTASection';
import { SEOHead } from '../components/common/SEOHead';

export const FAQPage: React.FC = () => {
  const { faqs: faqData } = useSiteContent();
  const [openIds, setOpenIds] = useState<string[]>(() => [faqData[0]?.id || '']);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');

  const categories = useMemo(() => ['All', ...Array.from(new Set(faqData.map((f) => f.category)))], [faqData]);

  const filtered = faqData.filter((f) => {
    const q = query.trim().toLowerCase();
    const matchesQ = !q || f.question.toLowerCase().includes(q) || f.answer.toLowerCase().includes(q);
    return matchesQ && (category === 'All' || f.category === category);
  });

  const toggle = (id: string) =>
    setOpenIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  return (
    <>
      <SEOHead
        title="Frequently Asked Questions"
        description="Answers to common questions about KJT TECHNOLOGIES services, pricing, project process, security and support."
        canonicalPath="/faq"
        breadcrumbs={[
          { name: 'Home', item: '/' },
          { name: 'FAQ', item: '/faq' },
        ]}
        customSchema={{
          '@type': 'FAQPage',
          mainEntity: faqData.map((item) => ({
            '@type': 'Question',
            name: item.question,
            acceptedAnswer: { '@type': 'Answer', text: item.answer },
          })),
        }}
      />

      <PageHeader
        title="Frequently asked questions"
        breadcrumbs={[{ label: 'FAQ' }]}
        intro="Answers about our services, pricing, process and support. Can't find what you need? Contact us."
      />

      <div className="container-page max-w-4xl py-12 sm:py-16">
        <div className="flex flex-col gap-4">
          <label className="relative block">
            <span className="sr-only">Search questions</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search questions, e.g. pricing, backup, CCTV"
              className="form-input pl-9"
            />
          </label>
          <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter by topic">
            {categories.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                aria-pressed={category === c}
                className={`whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm font-medium ${
                  category === c
                    ? 'border-navy-900 bg-navy-900 text-white'
                    : 'border-slate-300 bg-white text-ink-muted hover:text-ink'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <p className="mt-6 text-sm text-ink-subtle" aria-live="polite">
          {filtered.length} {filtered.length === 1 ? 'question' : 'questions'}
        </p>

        {filtered.length === 0 ? (
          <div className="mt-6 rounded-lg border border-line bg-surface-muted p-8 text-center">
            <p className="font-semibold text-navy-900">No matching questions.</p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setCategory('All');
              }}
              className="mt-3 text-sm font-semibold text-brand-600"
            >
              Clear search
            </button>
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {filtered.map((faq) => {
              const open = openIds.includes(faq.id);
              const panelId = `faq-${faq.id}`;
              return (
                <li key={faq.id}>
                  <h2>
                    <button
                      type="button"
                      onClick={() => toggle(faq.id)}
                      aria-expanded={open}
                      aria-controls={panelId}
                      className="flex w-full items-start justify-between gap-4 py-5 text-left"
                    >
                      <span className="text-[1.0625rem] font-semibold leading-snug text-navy-900">{faq.question}</span>
                      <ChevronDown
                        className={`mt-1 h-5 w-5 flex-shrink-0 text-ink-subtle transition-transform ${open ? 'rotate-180' : ''}`}
                        aria-hidden="true"
                      />
                    </button>
                  </h2>
                  <div id={panelId} hidden={!open} className="pb-6 pr-8 text-[0.9375rem] leading-relaxed text-ink-muted">
                    {faq.answer}
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <div className="mt-12 rounded-lg border border-line bg-surface-muted p-6 sm:p-8">
          <h2 className="text-lg font-semibold text-navy-900">Still have a question?</h2>
          <p className="mt-2 text-ink-muted">Send us a message or chat with us on WhatsApp during business hours.</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button to="/contact" variant="primary">
              Contact us
            </Button>
            <Button to="/book-consultation" variant="outline">
              Book a consultation
            </Button>
          </div>
        </div>
      </div>

      <CTASection />
    </>
  );
};
