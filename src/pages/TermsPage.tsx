/**
 * TERMS AND CONDITIONS — KJT TECHNOLOGIES
 * General website and engagement terms. Project-specific agreements take
 * precedence. Recommended: have the final wording reviewed by a legal adviser.
 */
import React from 'react';
import { companyConfig } from '../config/company';
import { PageHeader } from '../components/common/PageHeader';
import { SEOHead } from '../components/common/SEOHead';

export const TermsPage: React.FC = () => {
  const { name, legalName, contact } = companyConfig;
  return (
    <>
      <SEOHead
        title="Terms and Conditions"
        description="General terms for using the KJT TECHNOLOGIES website and engaging KJT TECHNOLOGIES for technology services."
        canonicalPath="/terms-and-conditions"
        breadcrumbs={[
          { name: 'Home', item: '/' },
          { name: 'Terms and Conditions', item: '/terms-and-conditions' },
        ]}
      />
      <PageHeader
        title="Terms and conditions"
        breadcrumbs={[{ label: 'Terms and conditions' }]}
        intro={`General terms for using this website and engaging ${legalName}.`}
      />

      <article className="container-page max-w-3xl py-12 sm:py-16 prose-kjt">
        <h2>1. Acceptance of terms</h2>
        <p>
          By using this website or engaging {name} for services such as software development, networking, CCTV
          installation, cybersecurity or IT support, you agree to these terms. Where a signed proposal, statement of
          work or service agreement exists for a project, that document takes precedence over these general terms.
        </p>

        <h2>2. Intellectual property</h2>
        <p>Unless otherwise agreed in writing:</p>
        <ul>
          <li>
            <strong>Client deliverables:</strong> once all agreed payments have been made, custom code, designs, database
            schemas and documentation created specifically for the client become the client's property.
          </li>
          <li>
            <strong>Pre-existing tools:</strong> {name} keeps ownership of its pre-existing tools, templates and general
            libraries used to deliver the work.
          </li>
        </ul>

        <h2>3. Confidentiality</h2>
        <p>
          Both parties will keep confidential any non-public technical, financial or business information shared during
          an engagement, including passwords and system designs. This obligation continues for five (5) years after the
          engagement ends.
        </p>

        <h2>4. Quality of work and warranty</h2>
        <p>
          We carry out our services with reasonable skill and care, following recognised good practice. Custom software
          deliverables include a 30-day post-launch period during which functional defects are corrected at no extra
          cost. Any longer warranty or support arrangement is set out in the project agreement.
        </p>

        <h2>5. Limitation of liability</h2>
        <p>
          {legalName} is not liable for indirect or consequential losses, including those caused by third-party internet
          outages, vulnerabilities in third-party products, or credentials mismanaged by the client. Our total liability
          is limited to the fees paid under the relevant agreement.
        </p>

        <h2>6. Website content</h2>
        <p>
          Information on this website is provided for general guidance. Prices, timeframes and service details are
          confirmed only in a written quotation.
        </p>

        <h2>7. Governing law</h2>
        <p>These terms are governed by the laws of the Republic of Uganda.</p>

        <h2>8. Contact</h2>
        <p>
          Questions about these terms can be sent to{' '}
          <a href={`mailto:${contact.primaryEmail}`} className="break-all">
            {contact.primaryEmail}
          </a>
          .
        </p>
      </article>
    </>
  );
};
