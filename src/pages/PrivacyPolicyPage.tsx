/**
 * PRIVACY POLICY — KJT TECHNOLOGIES
 * Keep this page accurate whenever a new data processor or form is added.
 * Recommended: have the final wording reviewed by a legal adviser.
 */
import React from 'react';
import { companyConfig } from '../config/company';
import { PageHeader } from '../components/common/PageHeader';
import { SEOHead } from '../components/common/SEOHead';

export const PrivacyPolicyPage: React.FC = () => {
  const { contact, address, legalName, name } = companyConfig;
  return (
    <>
      <SEOHead
        title="Privacy Policy"
        description="How KJT TECHNOLOGIES collects, uses, stores and protects information submitted through its website, including enquiries, quotations, consultations and newsletter subscriptions."
        canonicalPath="/privacy-policy"
        breadcrumbs={[
          { name: 'Home', item: '/' },
          { name: 'Privacy Policy', item: '/privacy-policy' },
        ]}
      />
      <PageHeader
        title="Privacy policy"
        breadcrumbs={[{ label: 'Privacy policy' }]}
        intro={`How ${name} collects, uses and protects your information.`}
      />

      <article className="container-page max-w-3xl py-12 sm:py-16 prose-kjt">
        <p>
          We treat your business information, project details and personal data with care. We do not sell, rent or trade
          personal data or project files.
        </p>

        <h2>1. Information we collect</h2>
        <p>We collect information you choose to give us when you use this website:</p>
        <ul>
          <li>
            <strong>Contact details:</strong> name, organisation, email address, phone and WhatsApp number when you contact
            us, request a quotation or book a consultation.
          </li>
          <li>
            <strong>Project information:</strong> project descriptions, requirements, budget range, timelines and any files
            you attach to a quotation request.
          </li>
          <li>
            <strong>Consultation details:</strong> preferred date and time, topic and meeting method.
          </li>
          <li>
            <strong>Newsletter subscriptions:</strong> your email address, the date you subscribed and, if applicable, the
            date you unsubscribed.
          </li>
          <li>
            <strong>Technical data:</strong> standard server logs (such as IP address and browser type) used for security,
            abuse prevention and performance.
          </li>
        </ul>

        <h2>2. How we use it</h2>
        <ul>
          <li>To respond to enquiries and prepare quotations.</li>
          <li>To schedule and hold consultations.</li>
          <li>To prevent spam and misuse of our forms.</li>
          <li>To send newsletter emails, only if you have subscribed.</li>
        </ul>

        <h2>3. How and where it is stored</h2>
        <p>
          Submissions are stored in a cloud PostgreSQL database provided by Supabase. Data is transmitted over encrypted
          HTTPS connections. Files attached to quotation requests are kept in private storage that is not publicly
          accessible and can only be opened by authorised staff.
        </p>

        <h2>4. Who can access it</h2>
        <p>
          Only authorised {name} staff can view enquiries, quotation requests, consultation bookings and subscriber lists.
          Database access rules prevent members of the public from viewing other people's submissions.
        </p>

        <h2>5. How long we keep it</h2>
        <ul>
          <li>
            <strong>Quotation requests and files:</strong> during the proposal process and for up to 24 months afterwards,
            unless you ask us to delete them sooner.
          </li>
          <li>
            <strong>Consultation records:</strong> up to 12 months after the appointment.
          </li>
          <li>
            <strong>General enquiries:</strong> up to 6 months after the enquiry is resolved.
          </li>
          <li>
            <strong>Newsletter subscriptions:</strong> until you unsubscribe or ask us to remove your address.
          </li>
        </ul>

        <h2>6. Service providers</h2>
        <p>We use the following providers to run this website:</p>
        <ul>
          <li>
            <strong>Vercel</strong> — website hosting and secure (HTTPS) delivery.
          </li>
          <li>
            <strong>Supabase</strong> — database, staff authentication and file storage.
          </li>
          <li>
            <strong>Web3Forms</strong> — delivers contact, quotation and consultation notifications to our inbox.
          </li>
          <li>
            <strong>Resend</strong> — sends newsletter emails, including the welcome email.
          </li>
          <li>
            <strong>Google Fonts</strong> — delivers the typefaces used on this site.
          </li>
          <li>
            <strong>Google Maps</strong> — the map on our contact page (loaded from Google when you view that page).
          </li>
        </ul>
        <p>These providers may only process data to provide their services to us.</p>

        <h2>7. Cookies and browser storage</h2>
        <p>
          We do not use advertising or tracking cookies. The site uses your browser's local storage only for essential
          functions: remembering that you have seen the privacy notice, keeping staff signed in to the admin area, and
          keeping a copy of a successfully submitted quotation or booking so its reference can be shown to you.
        </p>

        <h2>8. Your rights</h2>
        <p>You can ask us at any time to:</p>
        <ul>
          <li>give you a copy of the personal information we hold about you;</li>
          <li>correct inaccurate information;</li>
          <li>delete your enquiries, bookings, quotation requests and uploaded files;</li>
          <li>stop sending you newsletters — every newsletter email also contains an unsubscribe link.</li>
        </ul>
        <p>
          To make a request, email{' '}
          <a href={`mailto:${contact.primaryEmail}`} className="break-all">
            {contact.primaryEmail}
          </a>{' '}
          with the subject “Data request”, or call {contact.displayPhone}.
        </p>

        <h2>9. Contact</h2>
        <p>
          {legalName}
          <br />
          {address.fullFormatted}
          <br />
          Phone: {contact.displayPhone}
          <br />
          Email:{' '}
          <a href={`mailto:${contact.primaryEmail}`} className="break-all">
            {contact.primaryEmail}
          </a>
        </p>
      </article>
    </>
  );
};
