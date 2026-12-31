/**
 * =====================================================================
 * KJT TECHNOLOGIES - MAIN APPLICATION ROUTER & ROUTE DIRECTORY
 * =====================================================================
 * 
 * ROUTING ARCHITECTURE:
 * This file configures the single-page application (SPA) client-side routes
 * using React Router. All navigation occurs without reloading the page.
 * 
 * Public Routes: Wrapped within <Layout />, sharing the common Navbar and Footer.
 * Protected Admin Routes: Wrapped within <AdminLayout />, protected by authentication.
 * 
 * HOSTING:
 * // HOSTING: This rewrite supports React Router routes on Vercel.
 * On Vercel, `vercel.json` provides a catch-all rewrite rule (`"source": "/(.*)", "destination": "/index.html"`)
 * so that direct browser visits to any nested path (e.g., /services/cybersecurity or /request-quote)
 * are served the SPA bundle and resolved by this router.
 * =====================================================================
 */

import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Layout } from './components/layout/Layout';
import { HomePage } from './pages/HomePage';

// Every other page is loaded on demand so the first visit downloads less JavaScript.
const page = <T extends string>(loader: () => Promise<Record<T, React.ComponentType>>, name: T) =>
  lazy(() => loader().then((m) => ({ default: m[name] })));

const AboutPage = page(() => import('./pages/AboutPage'), 'AboutPage');
const ServicesPage = page(() => import('./pages/ServicesPage'), 'ServicesPage');
const ServiceDetailPage = page(() => import('./pages/ServiceDetailPage'), 'ServiceDetailPage');
const ProjectsPage = page(() => import('./pages/ProjectsPage'), 'ProjectsPage');
const SolutionsPage = page(() => import('./pages/SolutionsPage'), 'SolutionsPage');
const SolutionDetailPage = page(() => import('./pages/SolutionsPage'), 'SolutionDetailPage');
const SkuloraPage = page(() => import('./pages/SkuloraPage'), 'SkuloraPage');
const FounderPage = page(() => import('./pages/FounderPage'), 'FounderPage');
const ProjectDetailPage = page(() => import('./pages/ProjectDetailPage'), 'ProjectDetailPage');
const BlogPage = page(() => import('./pages/BlogPage'), 'BlogPage');
const BlogPostDetailPage = page(() => import('./pages/BlogPostDetailPage'), 'BlogPostDetailPage');
const FAQPage = page(() => import('./pages/FAQPage'), 'FAQPage');
const ContactPage = page(() => import('./pages/ContactPage'), 'ContactPage');
const PrivacyPolicyPage = page(() => import('./pages/PrivacyPolicyPage'), 'PrivacyPolicyPage');
const TermsPage = page(() => import('./pages/TermsPage'), 'TermsPage');
const NotFoundPage = page(() => import('./pages/NotFoundPage'), 'NotFoundPage');
const QuoteRequestPage = page(() => import('./pages/QuoteRequestPage'), 'QuoteRequestPage');
const ConsultationBookingPage = page(() => import('./pages/ConsultationBookingPage'), 'ConsultationBookingPage');
const NewsletterUnsubscribePage = page(() => import('./pages/NewsletterUnsubscribePage'), 'NewsletterUnsubscribePage');

// Admin CMS
const AdminLoginPage = page(() => import('./pages/admin/AdminLoginPage'), 'AdminLoginPage');
const AdminSetupPage = page(() => import('./pages/admin/AdminSetupPage'), 'AdminSetupPage');
const AdminLayout = page(() => import('./components/admin/AdminLayout'), 'AdminLayout');
const AdminDashboardPage = page(() => import('./pages/admin/AdminDashboardPage'), 'AdminDashboardPage');
const ArticleEditorPage = page(() => import('./pages/admin/ArticleEditorPage'), 'ArticleEditorPage');
const MediaLibraryPage = page(() => import('./pages/admin/MediaLibraryPage'), 'MediaLibraryPage');
const AdminQuotationsPage = page(() => import('./pages/admin/AdminQuotationsPage'), 'AdminQuotationsPage');
const AdminConsultationsPage = page(() => import('./pages/admin/AdminConsultationsPage'), 'AdminConsultationsPage');
const AdminNewsletterPage = page(() => import('./pages/admin/AdminNewsletterPage'), 'AdminNewsletterPage');
const AdminProjectsPage = page(() => import('./pages/admin/AdminProjectsPage'), 'AdminProjectsPage');
const AdminProjectEditorPage = page(() => import('./pages/admin/AdminProjectEditorPage'), 'AdminProjectEditorPage');
const AdminProjectPreviewPage = page(() => import('./pages/admin/AdminProjectPreviewPage'), 'AdminProjectPreviewPage');
const AdminEnquiriesPage = page(() => import('./pages/admin/AdminEnquiriesPage'), 'AdminEnquiriesPage');
const AdminCampaignEditorPage = page(() => import('./pages/admin/AdminCampaignEditorPage'), 'AdminCampaignEditorPage');
const AdminContentPage = page(() => import('./pages/admin/AdminContentPage'), 'AdminContentPage');
const AdminArticlesPage = page(() => import('./pages/admin/AdminArticlesPage'), 'AdminArticlesPage');
// Business & document management centre
const AdminDocumentsPage = page(() => import('./pages/admin/AdminDocumentsPage'), 'AdminDocumentsPage');
const AdminDocumentEditorPage = page(() => import('./pages/admin/AdminDocumentEditorPage'), 'AdminDocumentEditorPage');
const AdminClientsPage = page(() => import('./pages/admin/AdminClientsPage'), 'AdminClientsPage');
const AdminClientDetailPage = page(() => import('./pages/admin/AdminClientsPage'), 'AdminClientDetailPage');
const AdminEngagementsPage = page(() => import('./pages/admin/AdminEngagementsPage'), 'AdminEngagementsPage');
const AdminEngagementDetailPage = page(() => import('./pages/admin/AdminEngagementsPage'), 'AdminEngagementDetailPage');
const AdminTasksPage = page(() => import('./pages/admin/AdminTasksPage'), 'AdminTasksPage');
const AdminPaymentsPage = page(() => import('./pages/admin/AdminPaymentsPage'), 'AdminPaymentsPage');
const AdminBusinessProfilePage = page(() => import('./pages/admin/AdminBusinessProfilePage'), 'AdminBusinessProfilePage');
const AdminUsersPage = page(() => import('./pages/admin/AdminUsersPage'), 'AdminUsersPage');
const AdminProductsPage = page(() => import('./pages/admin/AdminProductsPage'), 'AdminProductsPage');
const AdminFounderPage = page(() => import('./pages/admin/AdminFounderPage'), 'AdminFounderPage');
const AdminSeoPage = page(() => import('./pages/admin/AdminSeoPage'), 'AdminSeoPage');
const AdminFounderPreviewPage = page(() => import('./pages/admin/AdminFounderPreviewPage'), 'AdminFounderPreviewPage');
const AdminActivityPage = page(() => import('./pages/admin/AdminActivityPage'), 'AdminActivityPage');
// Secure document links sent to clients (/d/<token>)
const SharedDocumentPage = page(() => import('./pages/SharedDocumentPage'), 'SharedDocumentPage');

const PageFallback: React.FC = () => (
  <div className="min-h-[50vh] flex items-center justify-center" role="status" aria-live="polite">
    <span className="h-6 w-6 rounded-full border-2 border-slate-300 border-t-brand-600 animate-spin" />
    <span className="sr-only">Loading…</span>
  </div>
);

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<PageFallback />}>
      <Routes>
        {/* =================================================================
            1. PUBLIC WEBSITE ROUTES
            Wrapped with <Layout /> for global header, navigation, and footer.
           ================================================================= */}
        <Route path="/" element={<Layout />}>
          {/* Home Page: Corporate overview, hero, metrics, core services, and trust signals */}
          <Route index element={<HomePage />} />

          {/* About Us: 9 comprehensive corporate identity and team engineering sections */}
          <Route path="about" element={<AboutPage />} />
          {/* Founder portfolio — content from CMS → Founder profile */}
          <Route path="founder" element={<FounderPage />} />

          {/* Services Catalog & Dynamic Single Service Deep-Dive Pages */}
          <Route path="services" element={<ServicesPage />} />
          <Route path="services/:slug" element={<ServiceDetailPage />} />

          {/* Portfolio & Case Studies: Enterprise projects, metrics, and architecture */}
          <Route path="solutions" element={<SolutionsPage />} />
          {/* SKULORA has a dedicated product page; the generic solution URL redirects to it. */}
          <Route path="products/skulora" element={<SkuloraPage />} />
          <Route path="products" element={<Navigate to="/solutions" replace />} />
          <Route path="solutions/skulora" element={<Navigate to="/products/skulora" replace />} />
          <Route path="solutions/:slug" element={<SolutionDetailPage />} />
          <Route path="projects" element={<ProjectsPage />} />
          <Route path="projects/:slug" element={<ProjectDetailPage />} />

          {/* Technology News & Insights Hub */}
          <Route path="blog" element={<BlogPage />} />
          <Route path="blog/:slug" element={<BlogPostDetailPage />} />
          <Route path="news" element={<BlogPage />} />
          <Route path="news/:slug" element={<BlogPostDetailPage />} />

          {/* Smart Multi-Step Quotation Request System */}
          <Route path="request-quote" element={<QuoteRequestPage />} />
          <Route path="quote" element={<QuoteRequestPage />} />

          {/* Dynamic Kampala-Time Consultation Booking System */}
          <Route path="book-consultation" element={<ConsultationBookingPage />} />
          <Route path="consultation" element={<ConsultationBookingPage />} />

          {/* Frequently Asked Questions */}
          <Route path="faq" element={<FAQPage />} />

          {/* Contact Us: phone, WhatsApp, email, enquiry form and map of the CMS address */}
          <Route path="contact" element={<ContactPage />} />

          {/* Legal Compliance & Terms */}
          <Route path="privacy-policy" element={<PrivacyPolicyPage />} />
          <Route path="privacy" element={<PrivacyPolicyPage />} />
          <Route path="terms-and-conditions" element={<TermsPage />} />
          <Route path="terms-of-service" element={<TermsPage />} />
          <Route path="terms" element={<TermsPage />} />

          {/* Newsletter unsubscribe (linked from emails) */}
          <Route path="newsletter/unsubscribe" element={<NewsletterUnsubscribePage />} />

          {/* 404 Catch-All Route */}
          <Route path="*" element={<NotFoundPage />} />
        </Route>

        {/* =================================================================
            2. ADMINISTRATOR CMS ROUTES
            Protected behind <AdminLayout /> with session verification.
           ================================================================= */}
        {/* Secure, expiring document link for clients — no site chrome, not indexed */}
        <Route path="/d/:token" element={<SharedDocumentPage />} />

        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route path="/admin/setup" element={<AdminSetupPage />} />
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="dashboard" element={<AdminDashboardPage />} />
          <Route path="projects" element={<AdminProjectsPage />} />
          <Route path="projects/new" element={<AdminProjectEditorPage />} />
          <Route path="projects/:id/edit" element={<AdminProjectEditorPage />} />
          <Route path="projects/:id/preview" element={<AdminProjectPreviewPage />} />
          <Route path="articles" element={<AdminArticlesPage />} />
          <Route path="quotations" element={<AdminQuotationsPage />} />
          <Route path="consultations" element={<AdminConsultationsPage />} />
          <Route path="articles/new" element={<ArticleEditorPage />} />
          <Route path="articles/edit/:id" element={<ArticleEditorPage />} />
          <Route path="media" element={<MediaLibraryPage />} />
          <Route path="newsletter" element={<AdminNewsletterPage />} />
          <Route path="newsletter/campaigns/new" element={<AdminCampaignEditorPage />} />
          <Route path="newsletter/campaigns/:id" element={<AdminCampaignEditorPage />} />
          <Route path="enquiries" element={<AdminEnquiriesPage />} />
          <Route path="content" element={<AdminContentPage />} />
          <Route path="founder" element={<AdminFounderPage />} />
          <Route path="seo" element={<AdminSeoPage />} />
          <Route path="founder/preview" element={<AdminFounderPreviewPage />} />
          <Route path="products" element={<AdminProductsPage />} />
          <Route path="documents" element={<AdminDocumentsPage />} />
          <Route path="documents/new" element={<AdminDocumentEditorPage />} />
          <Route path="documents/:id" element={<AdminDocumentEditorPage />} />
          <Route path="payments" element={<AdminPaymentsPage />} />
          <Route path="clients" element={<AdminClientsPage />} />
          <Route path="clients/:id" element={<AdminClientDetailPage />} />
          <Route path="engagements" element={<AdminEngagementsPage />} />
          <Route path="engagements/:id" element={<AdminEngagementDetailPage />} />
          <Route path="tasks" element={<AdminTasksPage />} />
          <Route path="business" element={<AdminBusinessProfilePage />} />
          <Route path="users" element={<AdminUsersPage />} />
          <Route path="activity" element={<AdminActivityPage />} />
        </Route>
      </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

