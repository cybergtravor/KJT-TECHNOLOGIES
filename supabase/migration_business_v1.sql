-- =====================================================================
-- KJT TECHNOLOGIES — BUSINESS & DOCUMENT MANAGEMENT CENTRE (v1)
-- =====================================================================
-- Run AFTER: setup.sql, migration_media_files.sql, migration_newsletter.sql,
--            migration_cms_v2.sql, migration_security_fixes.sql
--
-- ADDITIVE AND SAFE TO RE-RUN. Creates new tables only; never drops a
-- table, never deletes or rewrites existing rows. Existing role values
-- (superadmin, admin, editor) keep exactly the access they had.
--
-- What it adds
--   1. Roles: finance, project_manager, staff (editor = "Content Manager")
--      plus is_active, and closes a privilege-escalation hole: CMS users
--      could previously UPDATE their own admin_profiles.role.
--   2. business_profile      company letterhead / tax / bank details
--   3. document_types        28 document types with numbering prefixes
--   4. kjt_sequences         gap-tolerant, never-reused server numbering
--   5. clients, engagements (client projects), tasks, client_activities,
--      workflow_stages       client workflow and timeline
--   6. documents             quotations, invoices, receipts, agreements…
--                            totals calculated ON THE SERVER
--   7. payments              partial / multiple payments, receipts
--   8. document_shares       expiring, revocable, unguessable links
--   9. document_events       per-document history
--  10. products              website Solutions (e.g. Skulora)
--
-- Security model: Row Level Security on every table. Money columns,
-- numbers, statuses set by payments, and share tokens can only be changed
-- through SECURITY DEFINER functions that check the caller's role.
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- =====================================================================
-- 1. ROLES
-- =====================================================================
ALTER TABLE public.admin_profiles ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE public.admin_profiles ADD COLUMN IF NOT EXISTS job_title VARCHAR(120);

DO $$
DECLARE c TEXT;
BEGIN
  -- Replace the role CHECK constraint with a superset (existing values stay valid).
  FOR c IN SELECT conname FROM pg_constraint
            WHERE conrelid = 'public.admin_profiles'::regclass AND contype = 'c'
              AND pg_get_constraintdef(oid) ILIKE '%role%'
  LOOP
    EXECUTE format('ALTER TABLE public.admin_profiles DROP CONSTRAINT %I', c);
  END LOOP;
  ALTER TABLE public.admin_profiles ADD CONSTRAINT admin_profiles_role_check
    CHECK (role IN ('superadmin', 'admin', 'editor', 'finance', 'project_manager', 'staff'));
END $$;

-- Privilege escalation fix: a signed-in CMS user may change only their own
-- display name and initials — never role, email, id or is_active.
REVOKE UPDATE ON public.admin_profiles FROM authenticated;
GRANT UPDATE (full_name, avatar_initials) ON public.admin_profiles TO authenticated;

-- The caller's active CMS role, or NULL.
CREATE OR REPLACE FUNCTION public.cms_role()
RETURNS TEXT LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT role FROM public.admin_profiles WHERE id = auth.uid() AND is_active;
$$;

-- TRUE when the caller's active role is one of p_roles.
CREATE OR REPLACE FUNCTION public.has_cms_role(VARIADIC p_roles TEXT[])
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE((SELECT role FROM public.admin_profiles WHERE id = auth.uid() AND is_active) = ANY (p_roles), FALSE);
$$;

-- Website content roles (unchanged meaning for existing users; new
-- business-only roles do NOT get website/content editing rights).
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.admin_profiles
                  WHERE id = auth.uid() AND is_active AND role IN ('superadmin', 'admin', 'editor'));
$$;

CREATE OR REPLACE FUNCTION public.is_manager()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.admin_profiles
                  WHERE id = auth.uid() AND is_active AND role IN ('superadmin', 'admin'));
$$;

-- Finance: documents, payments, receipts.
CREATE OR REPLACE FUNCTION public.is_finance()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_cms_role('superadmin', 'admin', 'finance');
$$;

-- Project delivery: clients, engagements, tasks, non-financial documents.
CREATE OR REPLACE FUNCTION public.is_project_lead()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_cms_role('superadmin', 'admin', 'project_manager');
$$;

-- Anyone working in the business side of the CMS.
CREATE OR REPLACE FUNCTION public.is_business_user()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_cms_role('superadmin', 'admin', 'finance', 'project_manager', 'staff');
$$;

REVOKE ALL ON FUNCTION public.cms_role(), public.has_cms_role(TEXT[]), public.is_admin(), public.is_manager(),
  public.is_finance(), public.is_project_lead(), public.is_business_user() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cms_role(), public.has_cms_role(TEXT[]), public.is_admin(), public.is_manager(),
  public.is_finance(), public.is_project_lead(), public.is_business_user() TO authenticated, service_role;

-- Team directory (names for assignment lists) — no emails for non-managers.
CREATE OR REPLACE FUNCTION public.cms_directory()
RETURNS TABLE (id UUID, full_name TEXT, role TEXT, job_title TEXT, email TEXT, is_active BOOLEAN)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.id, p.full_name::TEXT, p.role::TEXT, p.job_title::TEXT,
         CASE WHEN public.is_manager() OR p.id = auth.uid() THEN p.email::TEXT END,
         p.is_active
    FROM public.admin_profiles p
   WHERE public.cms_role() IS NOT NULL
   ORDER BY p.full_name;
$$;
REVOKE ALL ON FUNCTION public.cms_directory() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cms_directory() TO authenticated;

-- Super administrator: give an EXISTING Supabase Auth user a CMS role.
-- (Creating the login itself happens in Supabase → Authentication, or the
-- user signs up; no service-role key is needed in the browser.)
CREATE OR REPLACE FUNCTION public.admin_add_cms_user(p_email TEXT, p_full_name TEXT, p_role TEXT, p_job_title TEXT DEFAULT NULL)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id UUID;
BEGIN
  IF NOT public.has_cms_role('superadmin') THEN
    RAISE EXCEPTION 'Only a super administrator can add CMS users.' USING ERRCODE = '42501';
  END IF;
  IF p_role NOT IN ('superadmin', 'admin', 'editor', 'finance', 'project_manager', 'staff') THEN
    RAISE EXCEPTION 'Unknown role.' USING ERRCODE = '22023';
  END IF;
  SELECT id INTO v_id FROM auth.users WHERE lower(email) = lower(trim(p_email));
  IF v_id IS NULL THEN
    RAISE EXCEPTION 'No login exists for %. Create the user in Supabase → Authentication → Users first.', p_email USING ERRCODE = 'P0002';
  END IF;
  IF EXISTS (SELECT 1 FROM public.admin_profiles WHERE id = v_id) THEN
    RAISE EXCEPTION 'This person already has CMS access.' USING ERRCODE = '23505';
  END IF;
  INSERT INTO public.admin_profiles (id, email, full_name, role, job_title, avatar_initials)
  VALUES (v_id, lower(trim(p_email)), left(trim(p_full_name), 200), p_role, NULLIF(trim(p_job_title), ''),
          upper(left(regexp_replace(trim(p_full_name), '(\w)\w*\s*', '\1', 'g'), 3)));
  RETURN v_id;
END;
$$;

-- Super administrator: change role / active state / job title.
CREATE OR REPLACE FUNCTION public.admin_update_cms_user(p_id UUID, p_role TEXT, p_is_active BOOLEAN, p_full_name TEXT, p_job_title TEXT)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_cms_role('superadmin') THEN
    RAISE EXCEPTION 'Only a super administrator can change CMS users.' USING ERRCODE = '42501';
  END IF;
  IF p_role NOT IN ('superadmin', 'admin', 'editor', 'finance', 'project_manager', 'staff') THEN
    RAISE EXCEPTION 'Unknown role.' USING ERRCODE = '22023';
  END IF;
  IF p_id = auth.uid() AND (p_role <> 'superadmin' OR NOT p_is_active) THEN
    RAISE EXCEPTION 'You cannot remove your own super administrator access.' USING ERRCODE = '42501';
  END IF;
  IF (p_role <> 'superadmin' OR NOT p_is_active)
     AND NOT EXISTS (SELECT 1 FROM public.admin_profiles WHERE role = 'superadmin' AND is_active AND id <> p_id) THEN
    RAISE EXCEPTION 'At least one active super administrator must remain.' USING ERRCODE = '42501';
  END IF;
  UPDATE public.admin_profiles
     SET role = p_role, is_active = p_is_active,
         full_name = COALESCE(NULLIF(left(trim(p_full_name), 200), ''), full_name),
         job_title = NULLIF(trim(p_job_title), ''), updated_at = NOW()
   WHERE id = p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'User not found.' USING ERRCODE = 'P0002'; END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_add_cms_user(TEXT, TEXT, TEXT, TEXT), public.admin_update_cms_user(UUID, TEXT, BOOLEAN, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_add_cms_user(TEXT, TEXT, TEXT, TEXT), public.admin_update_cms_user(UUID, TEXT, BOOLEAN, TEXT, TEXT) TO authenticated;

-- =====================================================================
-- 2. BUSINESS PROFILE (letterhead details) — single row, id = 1
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.business_profile (
    id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    company_name VARCHAR(200) NOT NULL DEFAULT 'KJT TECHNOLOGIES',
    tagline VARCHAR(200) DEFAULT 'ACCELERATING INNOVATION, SECURING DATA',
    logo_url TEXT DEFAULT '/images/branding/kjt-logo.png',
    address TEXT,
    phone VARCHAR(80),
    email VARCHAR(254),
    website VARCHAR(200),
    registration_number VARCHAR(100),   -- left empty until the company supplies it
    tax_number VARCHAR(100),            -- TIN; left empty until supplied
    tax_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    tax_label VARCHAR(40) DEFAULT 'VAT',
    tax_rate NUMERIC(5,2) CHECK (tax_rate IS NULL OR (tax_rate >= 0 AND tax_rate <= 100)),
    currency CHAR(3) NOT NULL DEFAULT 'UGX',
    number_prefix VARCHAR(10) NOT NULL DEFAULT 'KJT' CHECK (number_prefix ~ '^[A-Z0-9]{1,10}$'),
    number_padding SMALLINT NOT NULL DEFAULT 4 CHECK (number_padding BETWEEN 3 AND 8),
    include_year BOOLEAN NOT NULL DEFAULT TRUE,
    bank_details TEXT,
    mobile_money_details TEXT,
    default_payment_terms TEXT,
    default_notes TEXT,
    signatory_name VARCHAR(200),
    signatory_title VARCHAR(200),
    footer_text TEXT,
    brand_color CHAR(7) NOT NULL DEFAULT '#071B3D' CHECK (brand_color ~ '^#[0-9a-fA-F]{6}$'),
    accent_color CHAR(7) NOT NULL DEFAULT '#0756A8' CHECK (accent_color ~ '^#[0-9a-fA-F]{6}$'),
    updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
INSERT INTO public.business_profile (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
ALTER TABLE public.business_profile ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_business_profile_touch ON public.business_profile;
CREATE TRIGGER trg_business_profile_touch BEFORE UPDATE ON public.business_profile
FOR EACH ROW EXECUTE FUNCTION public.cms_touch_updated_at();

DROP POLICY IF EXISTS "Business users read business profile" ON public.business_profile;
CREATE POLICY "Business users read business profile" ON public.business_profile
FOR SELECT TO authenticated USING ((SELECT public.cms_role()) IS NOT NULL);
DROP POLICY IF EXISTS "Managers update business profile" ON public.business_profile;
CREATE POLICY "Managers update business profile" ON public.business_profile
FOR UPDATE TO authenticated USING ((SELECT public.is_manager())) WITH CHECK ((SELECT public.is_manager()));
GRANT SELECT, UPDATE ON public.business_profile TO authenticated;

-- =====================================================================
-- 3. DOCUMENT TYPES
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.document_types (
    code VARCHAR(40) PRIMARY KEY CHECK (code ~ '^[a-z0-9_]+$'),
    label VARCHAR(80) NOT NULL,
    prefix VARCHAR(8) NOT NULL CHECK (prefix ~ '^[A-Z0-9]{2,8}$'),
    category VARCHAR(20) NOT NULL CHECK (category IN ('financial', 'commercial', 'project', 'correspondence', 'custom')),
    is_financial BOOLEAN NOT NULL DEFAULT FALSE,   -- has line items and totals
    accepts_payments BOOLEAN NOT NULL DEFAULT FALSE,
    default_template VARCHAR(20) NOT NULL DEFAULT 'modern',
    description TEXT,
    default_terms TEXT,
    default_sections JSONB NOT NULL DEFAULT '[]'::jsonb,  -- [{heading, content}]
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    is_system BOOLEAN NOT NULL DEFAULT FALSE,
    sort_order INT NOT NULL DEFAULT 100,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_document_types_prefix ON public.document_types (prefix);
ALTER TABLE public.document_types ENABLE ROW LEVEL SECURITY;

INSERT INTO public.document_types (code, label, prefix, category, is_financial, accepts_payments, default_template, sort_order, is_system, description, default_sections) VALUES
  ('quotation',               'Quotation',                  'QUO', 'financial',      TRUE,  FALSE, 'financial',  10, TRUE, 'Price offer for goods or services, valid until a set date.', '[]'),
  ('proforma_invoice',        'Proforma Invoice',           'PRO', 'financial',      TRUE,  FALSE, 'financial',  20, TRUE, 'Advance invoice issued before work or delivery; not a demand for payment.', '[]'),
  ('invoice',                 'Invoice',                    'INV', 'financial',      TRUE,  TRUE,  'financial',  30, TRUE, 'Request for payment for goods or services supplied.', '[]'),
  ('tax_invoice',             'Tax Invoice',                'TAX', 'financial',      TRUE,  TRUE,  'financial',  40, TRUE, 'Invoice showing tax. Only use when the company is registered for tax.', '[]'),
  ('receipt',                 'Receipt',                    'RCT', 'financial',      TRUE,  FALSE, 'financial',  50, TRUE, 'Confirmation that a payment was received. Normally created automatically from a payment.', '[]'),
  ('payment_acknowledgement', 'Payment Acknowledgement',    'ACK', 'financial',      TRUE,  FALSE, 'minimalist', 60, TRUE, 'Letter acknowledging a payment or deposit.', '[]'),
  ('credit_note',             'Credit Note',                'CRN', 'financial',      TRUE,  FALSE, 'financial',  70, TRUE, 'Reduces the amount a client owes (refund, discount or correction).', '[]'),
  ('debit_note',              'Debit Note',                 'DBN', 'financial',      TRUE,  TRUE,  'financial',  80, TRUE, 'Increases the amount a client owes (additional charge or correction).', '[]'),
  ('statement',               'Statement of Account',       'STM', 'financial',      TRUE,  FALSE, 'financial',  90, TRUE, 'Summary of invoices and payments for a client.', '[]'),
  ('delivery_note',           'Delivery Note',              'DLN', 'financial',      TRUE,  FALSE, 'minimalist', 100, TRUE, 'Lists items delivered to the client for signature.', '[]'),
  ('purchase_order',          'Purchase Order',             'LPO', 'financial',      TRUE,  FALSE, 'financial',  110, TRUE, 'Order placed by KJT with a supplier.', '[]'),
  ('proposal',                'Project Proposal',           'PRP', 'commercial',     FALSE, FALSE, 'modern',     200, TRUE, 'Proposed solution, scope, timeline and investment.',
     '[{"heading":"Introduction","content":""},{"heading":"Understanding of requirements","content":""},{"heading":"Proposed solution","content":""},{"heading":"Scope of work","content":""},{"heading":"Timeline","content":""},{"heading":"Investment","content":""},{"heading":"Next steps","content":""}]'),
  ('technical_proposal',      'Technical Proposal',         'TPR', 'commercial',     FALSE, FALSE, 'technical',  210, TRUE, 'Detailed technical approach and architecture.',
     '[{"heading":"Background","content":""},{"heading":"Technical approach","content":""},{"heading":"Architecture","content":""},{"heading":"Security considerations","content":""},{"heading":"Implementation plan","content":""}]'),
  ('service_agreement',       'Service Agreement',          'AGR', 'commercial',     FALSE, FALSE, 'agreement',  220, TRUE, 'Agreement for the provision of services. Have it reviewed by a legal adviser before use.',
     '[{"heading":"Parties","content":""},{"heading":"Services","content":""},{"heading":"Fees and payment","content":""},{"heading":"Duration and termination","content":""},{"heading":"Confidentiality","content":""},{"heading":"Signatures","content":""}]'),
  ('maintenance_agreement',   'Maintenance / Support Agreement', 'MSA', 'commercial', FALSE, FALSE, 'agreement', 230, TRUE, 'Ongoing maintenance or support terms. Have it reviewed by a legal adviser before use.',
     '[{"heading":"Parties","content":""},{"heading":"Covered systems","content":""},{"heading":"Service levels","content":""},{"heading":"Fees","content":""},{"heading":"Term","content":""},{"heading":"Signatures","content":""}]'),
  ('nda',                     'Non-Disclosure Agreement',   'NDA', 'commercial',     FALSE, FALSE, 'agreement',  240, TRUE, 'Confidentiality agreement. Have it reviewed by a legal adviser before use.',
     '[{"heading":"Parties","content":""},{"heading":"Confidential information","content":""},{"heading":"Obligations","content":""},{"heading":"Term","content":""},{"heading":"Signatures","content":""}]'),
  ('project_plan',            'Project Plan',               'PLN', 'project',        FALSE, FALSE, 'technical',  300, TRUE, 'Milestones, responsibilities and schedule.',
     '[{"heading":"Objectives","content":""},{"heading":"Milestones","content":""},{"heading":"Responsibilities","content":""},{"heading":"Risks","content":""}]'),
  ('work_order',              'Work Order',                 'WKO', 'project',        FALSE, FALSE, 'minimalist', 310, TRUE, 'Instruction to carry out specific work.',
     '[{"heading":"Work to be carried out","content":""},{"heading":"Location and schedule","content":""},{"heading":"Assigned team","content":""}]'),
  ('job_card',                'Job Card',                   'JOB', 'project',        FALSE, FALSE, 'minimalist', 320, TRUE, 'Record of on-site or support work performed.',
     '[{"heading":"Reported issue","content":""},{"heading":"Work performed","content":""},{"heading":"Parts or materials","content":""},{"heading":"Client confirmation","content":""}]'),
  ('progress_report',         'Progress Report',            'RPT', 'project',        FALSE, FALSE, 'technical',  330, TRUE, 'Status update for a client project.',
     '[{"heading":"Summary","content":""},{"heading":"Completed this period","content":""},{"heading":"Planned next","content":""},{"heading":"Issues and risks","content":""}]'),
  ('technical_report',        'Technical Report',           'TRP', 'project',        FALSE, FALSE, 'technical',  340, TRUE, 'Assessment, audit or investigation findings.',
     '[{"heading":"Executive summary","content":""},{"heading":"Scope","content":""},{"heading":"Findings","content":""},{"heading":"Recommendations","content":""}]'),
  ('meeting_minutes',         'Meeting Minutes',            'MIN', 'project',        FALSE, FALSE, 'minimalist', 350, TRUE, 'Record of a meeting, decisions and actions.',
     '[{"heading":"Attendees","content":""},{"heading":"Agenda","content":""},{"heading":"Discussion","content":""},{"heading":"Decisions","content":""},{"heading":"Action items","content":""}]'),
  ('completion_certificate',  'Completion Certificate',     'CMP', 'project',        FALSE, FALSE, 'agreement',  360, TRUE, 'Confirms that the agreed work has been completed.',
     '[{"heading":"Project","content":""},{"heading":"Confirmation","content":""},{"heading":"Signatures","content":""}]'),
  ('handover_certificate',    'Handover Certificate',       'HND', 'project',        FALSE, FALSE, 'agreement',  370, TRUE, 'Confirms handover of systems, credentials and documentation.',
     '[{"heading":"Items handed over","content":""},{"heading":"Confirmation","content":""},{"heading":"Signatures","content":""}]'),
  ('letter',                  'Official Letter',            'LTR', 'correspondence', FALSE, FALSE, 'minimalist', 400, TRUE, 'Letter on company letterhead.', '[{"heading":"","content":""}]'),
  ('memo',                    'Internal Memo',              'MEM', 'correspondence', FALSE, FALSE, 'minimalist', 410, TRUE, 'Internal communication.', '[{"heading":"","content":""}]'),
  ('certificate',             'Certificate',                'CRT', 'correspondence', FALSE, FALSE, 'agreement',  420, TRUE, 'Certificate of training, attendance or recognition.', '[{"heading":"","content":""}]'),
  ('custom',                  'Custom Document',            'DOC', 'custom',         FALSE, FALSE, 'modern',     900, TRUE, 'Any other document on company letterhead.', '[{"heading":"","content":""}]')
ON CONFLICT (code) DO NOTHING;

DROP POLICY IF EXISTS "CMS users read document types" ON public.document_types;
CREATE POLICY "CMS users read document types" ON public.document_types
FOR SELECT TO authenticated USING ((SELECT public.cms_role()) IS NOT NULL);
DROP POLICY IF EXISTS "Managers manage document types" ON public.document_types;
CREATE POLICY "Managers manage document types" ON public.document_types
FOR ALL TO authenticated USING ((SELECT public.is_manager())) WITH CHECK ((SELECT public.is_manager()));
GRANT SELECT, INSERT, UPDATE ON public.document_types TO authenticated;

-- System types cannot be deleted (documents reference them); deactivate instead.
CREATE OR REPLACE FUNCTION public.document_types_guard()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.code <> OLD.code THEN RAISE EXCEPTION 'A document type code cannot be changed.'; END IF;
    IF OLD.is_system AND (NEW.is_financial <> OLD.is_financial OR NEW.accepts_payments <> OLD.accepts_payments OR NEW.category <> OLD.category) THEN
      RAISE EXCEPTION 'The behaviour of a built-in document type cannot be changed.';
    END IF;
    NEW.is_system := OLD.is_system;
  ELSIF TG_OP = 'INSERT' THEN
    NEW.is_system := FALSE;
    NEW.accepts_payments := FALSE;  -- custom types never take payments
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_document_types_guard ON public.document_types;
CREATE TRIGGER trg_document_types_guard BEFORE INSERT OR UPDATE ON public.document_types
FOR EACH ROW EXECUTE FUNCTION public.document_types_guard();

-- =====================================================================
-- 4. SEQUENCES — numbers are allocated atomically and never reused
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.kjt_sequences (
    seq_key VARCHAR(60) NOT NULL,
    seq_year SMALLINT NOT NULL,
    last_value INT NOT NULL DEFAULT 0,
    PRIMARY KEY (seq_key, seq_year)
);
ALTER TABLE public.kjt_sequences ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.kjt_sequences FROM anon, authenticated;

-- Returns e.g. KJT-INV-2026-0001. p_year = 0 means "no year in the number".
CREATE OR REPLACE FUNCTION public.kjt_next_number(p_key TEXT, p_prefix TEXT)
RETURNS TEXT LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  bp public.business_profile%ROWTYPE;
  v_year SMALLINT;
  v_n INT;
BEGIN
  SELECT * INTO bp FROM public.business_profile WHERE id = 1;
  v_year := CASE WHEN COALESCE(bp.include_year, TRUE)
                 THEN EXTRACT(YEAR FROM (NOW() AT TIME ZONE 'Africa/Kampala'))::SMALLINT ELSE 0 END;
  INSERT INTO public.kjt_sequences AS s (seq_key, seq_year, last_value) VALUES (p_key, v_year, 1)
  ON CONFLICT (seq_key, seq_year) DO UPDATE SET last_value = s.last_value + 1
  RETURNING last_value INTO v_n;
  RETURN concat_ws('-', COALESCE(bp.number_prefix, 'KJT'), p_prefix,
                   CASE WHEN v_year > 0 THEN v_year::TEXT END,
                   lpad(v_n::TEXT, COALESCE(bp.number_padding, 4), '0'));
END;
$$;
REVOKE ALL ON FUNCTION public.kjt_next_number(TEXT, TEXT) FROM PUBLIC, anon, authenticated;

-- =====================================================================
-- 5. CLIENTS, WORKFLOW, ENGAGEMENTS, TASKS, TIMELINE
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.clients (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reference VARCHAR(40) UNIQUE,
    kind VARCHAR(20) NOT NULL DEFAULT 'organisation' CHECK (kind IN ('organisation', 'individual')),
    name VARCHAR(200) NOT NULL CHECK (length(trim(name)) > 0),
    contact_person VARCHAR(200),
    email VARCHAR(254) CHECK (email IS NULL OR email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
    phone VARCHAR(60),
    alt_phone VARCHAR(60),
    address TEXT,
    city VARCHAR(120),
    country VARCHAR(120) DEFAULT 'Uganda',
    tax_number VARCHAR(100),
    website VARCHAR(200),
    industry VARCHAR(120),
    status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('prospect', 'active', 'inactive')),
    source VARCHAR(60),
    notes TEXT,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_clients_name ON public.clients (lower(name));
CREATE INDEX IF NOT EXISTS idx_clients_email ON public.clients (lower(email));
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.workflow_stages (
    code VARCHAR(40) PRIMARY KEY CHECK (code ~ '^[a-z0-9_]+$'),
    label VARCHAR(80) NOT NULL,
    description TEXT,
    sort_order INT NOT NULL DEFAULT 100,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);
ALTER TABLE public.workflow_stages ENABLE ROW LEVEL SECURITY;
INSERT INTO public.workflow_stages (code, label, sort_order, description) VALUES
  ('enquiry',     'Enquiry received',      10,  'A request has come in and needs a response.'),
  ('review',      'Requirements review',   20,  'Understanding the need; meetings and site visits.'),
  ('quotation',   'Quotation',             30,  'Preparing or awaiting response to a quotation.'),
  ('approval',    'Client approval',       40,  'Waiting for the client to accept.'),
  ('agreement',   'Agreement',             50,  'Contract or service agreement being signed.'),
  ('setup',       'Project set-up',        60,  'Team, plan and kick-off.'),
  ('in_progress', 'Work in progress',      70,  'Delivery is under way.'),
  ('completion',  'Completion',            80,  'Testing and client acceptance.'),
  ('handover',    'Handover',              90,  'Systems, credentials and documentation handed over.'),
  ('invoicing',   'Invoicing',             100, 'Final or milestone invoice issued.'),
  ('payment',     'Payment',               110, 'Awaiting or recording payment.'),
  ('closed',      'Closed (receipted)',    120, 'Paid, receipted and closed.')
ON CONFLICT (code) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.engagements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reference VARCHAR(40) UNIQUE,
    client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE RESTRICT,
    title VARCHAR(250) NOT NULL CHECK (length(trim(title)) > 0),
    description TEXT,
    service VARCHAR(120),
    stage VARCHAR(40) NOT NULL DEFAULT 'enquiry' REFERENCES public.workflow_stages(code) ON UPDATE CASCADE,
    status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'on_hold', 'completed', 'cancelled')),
    priority VARCHAR(10) NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
    owner_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    start_date DATE,
    due_date DATE,
    completed_at TIMESTAMPTZ,
    estimated_value NUMERIC(14,2) CHECK (estimated_value IS NULL OR estimated_value >= 0),
    currency CHAR(3) NOT NULL DEFAULT 'UGX',
    source_enquiry_id UUID,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_engagements_client ON public.engagements (client_id);
CREATE INDEX IF NOT EXISTS idx_engagements_stage ON public.engagements (stage) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_engagements_owner ON public.engagements (owner_id);
ALTER TABLE public.engagements ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    engagement_id UUID REFERENCES public.engagements(id) ON DELETE CASCADE,
    client_id UUID REFERENCES public.clients(id) ON DELETE CASCADE,
    title VARCHAR(250) NOT NULL CHECK (length(trim(title)) > 0),
    description TEXT,
    kind VARCHAR(20) NOT NULL DEFAULT 'task' CHECK (kind IN ('task', 'meeting', 'deliverable', 'approval', 'deadline')),
    status VARCHAR(20) NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'in_progress', 'done', 'cancelled')),
    priority VARCHAR(10) NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
    due_at TIMESTAMPTZ,
    assigned_to UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    completed_at TIMESTAMPTZ,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_tasks_engagement ON public.tasks (engagement_id);
CREATE INDEX IF NOT EXISTS idx_tasks_client ON public.tasks (client_id);
CREATE INDEX IF NOT EXISTS idx_tasks_assigned ON public.tasks (assigned_to) WHERE status IN ('todo', 'in_progress');
CREATE INDEX IF NOT EXISTS idx_tasks_due ON public.tasks (due_at) WHERE status IN ('todo', 'in_progress');
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.client_activities (
    id BIGSERIAL PRIMARY KEY,
    client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
    engagement_id UUID REFERENCES public.engagements(id) ON DELETE SET NULL,
    kind VARCHAR(20) NOT NULL DEFAULT 'note' CHECK (kind IN ('note', 'call', 'email', 'meeting', 'stage_change', 'document', 'payment', 'system')),
    body TEXT NOT NULL CHECK (length(trim(body)) > 0 AND length(body) <= 10000),
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_by_name VARCHAR(200),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_client_activities_client ON public.client_activities (client_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_client_activities_engagement ON public.client_activities (engagement_id);
ALTER TABLE public.client_activities ENABLE ROW LEVEL SECURITY;

-- Reference numbers, timestamps and stage history for clients/engagements.
CREATE OR REPLACE FUNCTION public.clients_before_write()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.reference := public.kjt_next_number('client', 'CLT');
    NEW.created_by := auth.uid();
    NEW.created_at := NOW();
  ELSE
    NEW.reference := OLD.reference;
    NEW.created_by := OLD.created_by;
    NEW.created_at := OLD.created_at;
  END IF;
  NEW.email := NULLIF(lower(trim(NEW.email)), '');
  NEW.name := trim(NEW.name);
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_clients_before_write ON public.clients;
CREATE TRIGGER trg_clients_before_write BEFORE INSERT OR UPDATE ON public.clients
FOR EACH ROW EXECUTE FUNCTION public.clients_before_write();

CREATE OR REPLACE FUNCTION public.actor_name()
RETURNS TEXT LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE((SELECT full_name FROM public.admin_profiles WHERE id = auth.uid()), 'System');
$$;
REVOKE ALL ON FUNCTION public.actor_name() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.actor_name() TO authenticated;

CREATE OR REPLACE FUNCTION public.engagements_before_write()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.reference := public.kjt_next_number('engagement', 'PRJ');
    NEW.created_by := auth.uid();
    NEW.created_at := NOW();
  ELSE
    NEW.reference := OLD.reference;
    NEW.created_by := OLD.created_by;
    NEW.created_at := OLD.created_at;
  END IF;
  IF NEW.status = 'completed' AND NEW.completed_at IS NULL THEN NEW.completed_at := NOW(); END IF;
  IF NEW.status <> 'completed' THEN NEW.completed_at := NULL; END IF;
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_engagements_before_write ON public.engagements;
CREATE TRIGGER trg_engagements_before_write BEFORE INSERT OR UPDATE ON public.engagements
FOR EACH ROW EXECUTE FUNCTION public.engagements_before_write();

CREATE OR REPLACE FUNCTION public.engagements_after_write()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_label TEXT;
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.client_activities (client_id, engagement_id, kind, body, created_by, created_by_name)
    VALUES (NEW.client_id, NEW.id, 'system', format('Project %s "%s" created', NEW.reference, NEW.title), auth.uid(), public.actor_name());
  ELSIF NEW.stage IS DISTINCT FROM OLD.stage THEN
    SELECT label INTO v_label FROM public.workflow_stages WHERE code = NEW.stage;
    INSERT INTO public.client_activities (client_id, engagement_id, kind, body, created_by, created_by_name)
    VALUES (NEW.client_id, NEW.id, 'stage_change', format('%s moved to stage: %s', NEW.reference, COALESCE(v_label, NEW.stage)), auth.uid(), public.actor_name());
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.client_activities (client_id, engagement_id, kind, body, created_by, created_by_name)
    VALUES (NEW.client_id, NEW.id, 'system', format('%s status changed to %s', NEW.reference, replace(NEW.status, '_', ' ')), auth.uid(), public.actor_name());
  END IF;
  RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS trg_engagements_after_write ON public.engagements;
CREATE TRIGGER trg_engagements_after_write AFTER INSERT OR UPDATE ON public.engagements
FOR EACH ROW EXECUTE FUNCTION public.engagements_after_write();

CREATE OR REPLACE FUNCTION public.tasks_before_write()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.created_by := auth.uid();
    NEW.created_at := NOW();
    IF NEW.client_id IS NULL AND NEW.engagement_id IS NOT NULL THEN
      SELECT client_id INTO NEW.client_id FROM public.engagements WHERE id = NEW.engagement_id;
    END IF;
  ELSE
    NEW.created_by := OLD.created_by;
    NEW.created_at := OLD.created_at;
    -- Staff who are only the assignee may change status, nothing else.
    IF NOT (public.is_project_lead() OR public.is_finance()) THEN
      IF NEW.title IS DISTINCT FROM OLD.title OR NEW.description IS DISTINCT FROM OLD.description
         OR NEW.assigned_to IS DISTINCT FROM OLD.assigned_to OR NEW.due_at IS DISTINCT FROM OLD.due_at
         OR NEW.engagement_id IS DISTINCT FROM OLD.engagement_id OR NEW.client_id IS DISTINCT FROM OLD.client_id
         OR NEW.kind IS DISTINCT FROM OLD.kind OR NEW.priority IS DISTINCT FROM OLD.priority THEN
        RAISE EXCEPTION 'You can only update the status of tasks assigned to you.' USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;
  IF NEW.status = 'done' AND NEW.completed_at IS NULL THEN NEW.completed_at := NOW(); END IF;
  IF NEW.status <> 'done' THEN NEW.completed_at := NULL; END IF;
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_tasks_before_write ON public.tasks;
CREATE TRIGGER trg_tasks_before_write BEFORE INSERT OR UPDATE ON public.tasks
FOR EACH ROW EXECUTE FUNCTION public.tasks_before_write();

CREATE OR REPLACE FUNCTION public.client_activities_before_insert()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  NEW.created_by := auth.uid();
  NEW.created_by_name := public.actor_name();
  NEW.created_at := NOW();
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_client_activities_before_insert ON public.client_activities;
CREATE TRIGGER trg_client_activities_before_insert BEFORE INSERT ON public.client_activities
FOR EACH ROW WHEN (current_user IN ('authenticated', 'anon'))
EXECUTE FUNCTION public.client_activities_before_insert();

-- Policies -------------------------------------------------------------
DROP POLICY IF EXISTS "Business users read clients" ON public.clients;
CREATE POLICY "Business users read clients" ON public.clients
FOR SELECT TO authenticated USING ((SELECT public.is_business_user()));
DROP POLICY IF EXISTS "Finance and project leads add clients" ON public.clients;
CREATE POLICY "Finance and project leads add clients" ON public.clients
FOR INSERT TO authenticated WITH CHECK ((SELECT public.is_finance()) OR (SELECT public.is_project_lead()));
DROP POLICY IF EXISTS "Finance and project leads edit clients" ON public.clients;
CREATE POLICY "Finance and project leads edit clients" ON public.clients
FOR UPDATE TO authenticated
USING ((SELECT public.is_finance()) OR (SELECT public.is_project_lead()))
WITH CHECK (((SELECT public.is_finance()) OR (SELECT public.is_project_lead()))
            AND (deleted_at IS NULL OR (SELECT public.is_manager())));
GRANT SELECT, INSERT, UPDATE ON public.clients TO authenticated;

DROP POLICY IF EXISTS "Business users read stages" ON public.workflow_stages;
CREATE POLICY "Business users read stages" ON public.workflow_stages
FOR SELECT TO authenticated USING ((SELECT public.is_business_user()));
DROP POLICY IF EXISTS "Managers manage stages" ON public.workflow_stages;
CREATE POLICY "Managers manage stages" ON public.workflow_stages
FOR ALL TO authenticated USING ((SELECT public.is_manager())) WITH CHECK ((SELECT public.is_manager()));
GRANT SELECT, INSERT, UPDATE ON public.workflow_stages TO authenticated;

DROP POLICY IF EXISTS "Business users read engagements" ON public.engagements;
CREATE POLICY "Business users read engagements" ON public.engagements
FOR SELECT TO authenticated USING ((SELECT public.is_business_user()));
DROP POLICY IF EXISTS "Project leads add engagements" ON public.engagements;
CREATE POLICY "Project leads add engagements" ON public.engagements
FOR INSERT TO authenticated WITH CHECK ((SELECT public.is_project_lead()) OR (SELECT public.is_finance()));
DROP POLICY IF EXISTS "Project leads and finance edit engagements" ON public.engagements;
CREATE POLICY "Project leads and finance edit engagements" ON public.engagements
FOR UPDATE TO authenticated
USING ((SELECT public.is_project_lead()) OR (SELECT public.is_finance()))
WITH CHECK (((SELECT public.is_project_lead()) OR (SELECT public.is_finance()))
            AND (deleted_at IS NULL OR (SELECT public.is_manager())));
GRANT SELECT, INSERT, UPDATE ON public.engagements TO authenticated;

DROP POLICY IF EXISTS "Business users read tasks" ON public.tasks;
CREATE POLICY "Business users read tasks" ON public.tasks
FOR SELECT TO authenticated USING ((SELECT public.is_business_user()));
DROP POLICY IF EXISTS "Project leads add tasks" ON public.tasks;
CREATE POLICY "Project leads add tasks" ON public.tasks
FOR INSERT TO authenticated WITH CHECK ((SELECT public.is_project_lead()) OR (SELECT public.is_finance()));
DROP POLICY IF EXISTS "Project leads or assignee edit tasks" ON public.tasks;
CREATE POLICY "Project leads or assignee edit tasks" ON public.tasks
FOR UPDATE TO authenticated
USING ((SELECT public.is_project_lead()) OR (SELECT public.is_finance()) OR (assigned_to = (SELECT auth.uid()) AND (SELECT public.is_business_user())))
WITH CHECK ((SELECT public.is_project_lead()) OR (SELECT public.is_finance()) OR (assigned_to = (SELECT auth.uid()) AND (SELECT public.is_business_user())));
DROP POLICY IF EXISTS "Project leads delete tasks" ON public.tasks;
CREATE POLICY "Project leads delete tasks" ON public.tasks
FOR DELETE TO authenticated USING ((SELECT public.is_project_lead()));
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tasks TO authenticated;

DROP POLICY IF EXISTS "Business users read client timeline" ON public.client_activities;
CREATE POLICY "Business users read client timeline" ON public.client_activities
FOR SELECT TO authenticated USING ((SELECT public.is_business_user()));
DROP POLICY IF EXISTS "Business users add notes" ON public.client_activities;
CREATE POLICY "Business users add notes" ON public.client_activities
FOR INSERT TO authenticated
WITH CHECK ((SELECT public.is_business_user()) AND kind IN ('note', 'call', 'email', 'meeting'));
DROP POLICY IF EXISTS "Managers delete notes" ON public.client_activities;
CREATE POLICY "Managers delete notes" ON public.client_activities
FOR DELETE TO authenticated USING ((SELECT public.is_manager()) AND kind IN ('note', 'call', 'email', 'meeting'));
GRANT SELECT, INSERT, DELETE ON public.client_activities TO authenticated;
GRANT USAGE ON SEQUENCE public.client_activities_id_seq TO authenticated;

-- =====================================================================
-- 6. DOCUMENTS
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    type_code VARCHAR(40) NOT NULL REFERENCES public.document_types(code),
    number VARCHAR(60) NOT NULL UNIQUE,
    title VARCHAR(250),
    status VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN
      ('draft', 'pending_approval', 'approved', 'issued', 'sent', 'viewed', 'partially_paid', 'paid', 'overdue', 'cancelled', 'archived')),
    template VARCHAR(20) NOT NULL DEFAULT 'modern' CHECK (template IN ('modern', 'minimalist', 'financial', 'agreement', 'technical')),
    client_id UUID REFERENCES public.clients(id) ON DELETE RESTRICT,
    client_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
    engagement_id UUID REFERENCES public.engagements(id) ON DELETE SET NULL,
    related_document_id UUID REFERENCES public.documents(id) ON DELETE SET NULL,
    issue_date DATE NOT NULL DEFAULT ((NOW() AT TIME ZONE 'Africa/Kampala')::DATE),
    due_date DATE,
    valid_until DATE,
    currency CHAR(3) NOT NULL DEFAULT 'UGX' CHECK (currency ~ '^[A-Z]{3}$'),
    items JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(items) = 'array'),
    sections JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(sections) = 'array'),
    discount_type VARCHAR(10) NOT NULL DEFAULT 'none' CHECK (discount_type IN ('none', 'percent', 'amount')),
    discount_value NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (discount_value >= 0),
    tax_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    tax_label VARCHAR(40),
    tax_rate NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (tax_rate >= 0 AND tax_rate <= 100),
    subtotal NUMERIC(14,2) NOT NULL DEFAULT 0,
    discount_total NUMERIC(14,2) NOT NULL DEFAULT 0,
    tax_total NUMERIC(14,2) NOT NULL DEFAULT 0,
    total NUMERIC(14,2) NOT NULL DEFAULT 0,
    amount_paid NUMERIC(14,2) NOT NULL DEFAULT 0,
    balance NUMERIC(14,2) NOT NULL DEFAULT 0,
    introduction TEXT,
    notes TEXT,
    terms TEXT,
    internal_notes TEXT,            -- never shown to the client or on the PDF
    signatory_name VARCHAR(200),
    signatory_title VARCHAR(200),
    meta JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    approved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    approved_at TIMESTAMPTZ,
    issued_at TIMESTAMPTZ,
    sent_at TIMESTAMPTZ,
    first_viewed_at TIMESTAMPTZ,
    paid_at TIMESTAMPTZ,
    cancelled_at TIMESTAMPTZ,
    cancel_reason TEXT,
    archived_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_documents_type_status ON public.documents (type_code, status);
CREATE INDEX IF NOT EXISTS idx_documents_client ON public.documents (client_id);
CREATE INDEX IF NOT EXISTS idx_documents_engagement ON public.documents (engagement_id);
CREATE INDEX IF NOT EXISTS idx_documents_related ON public.documents (related_document_id);
CREATE INDEX IF NOT EXISTS idx_documents_created ON public.documents (created_at DESC);
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.document_is_financial(p_type TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE((SELECT is_financial FROM public.document_types WHERE code = p_type), FALSE);
$$;
REVOKE ALL ON FUNCTION public.document_is_financial(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.document_is_financial(TEXT) TO authenticated;

-- Can the caller write a document of this type?
CREATE OR REPLACE FUNCTION public.can_write_document(p_type TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.is_finance() OR (public.is_project_lead() AND NOT public.document_is_financial(p_type));
$$;
REVOKE ALL ON FUNCTION public.can_write_document(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_write_document(TEXT) TO authenticated;

-- Validates items, calculates every total, assigns the number, freezes the
-- client details at issue, enforces status transitions and locking.
-- Payment functions set kjt.system = 'on' to apply payment-driven statuses.
CREATE OR REPLACE FUNCTION public.documents_before_write()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  t public.document_types%ROWTYPE;
  bp public.business_profile%ROWTYPE;
  v_system BOOLEAN := COALESCE(current_setting('kjt.system', true), '') = 'on';
  v_items JSONB := '[]'::jsonb;
  v_item JSONB;
  v_qty NUMERIC; v_price NUMERIC; v_line NUMERIC;
  v_sub NUMERIC := 0; v_disc NUMERIC := 0; v_tax NUMERIC := 0;
  v_role TEXT := public.cms_role();
  v_allowed TEXT[];
  c RECORD;
BEGIN
  SELECT * INTO t FROM public.document_types WHERE code = NEW.type_code;
  IF NOT FOUND THEN RAISE EXCEPTION 'Unknown document type.'; END IF;
  SELECT * INTO bp FROM public.business_profile WHERE id = 1;

  IF TG_OP = 'INSERT' THEN
    IF NOT t.is_active THEN RAISE EXCEPTION 'This document type is switched off.'; END IF;
    NEW.number := public.kjt_next_number('doc_' || t.code, t.prefix);
    NEW.created_by := auth.uid();
    NEW.created_at := NOW();
    NEW.amount_paid := 0;
    NEW.approved_by := NULL; NEW.approved_at := NULL; NEW.issued_at := NULL; NEW.sent_at := NULL;
    NEW.first_viewed_at := NULL; NEW.paid_at := NULL; NEW.cancelled_at := NULL; NEW.archived_at := NULL;
    IF NOT v_system AND NEW.status NOT IN ('draft', 'pending_approval') THEN
      RAISE EXCEPTION 'New documents start as a draft.';
    END IF;
    IF NEW.template IS NULL THEN NEW.template := t.default_template; END IF;
    IF v_system AND NEW.status = 'issued' THEN NEW.issued_at := NOW(); END IF;
  ELSE
    -- Identity never changes.
    NEW.number := OLD.number;
    NEW.type_code := OLD.type_code;
    NEW.created_by := OLD.created_by;
    NEW.created_at := OLD.created_at;
    IF NOT v_system THEN
      NEW.amount_paid := OLD.amount_paid;
      NEW.paid_at := OLD.paid_at;
      NEW.first_viewed_at := OLD.first_viewed_at;
    END IF;

    -- Locking: once issued, content can no longer change.
    IF OLD.status NOT IN ('draft', 'pending_approval') AND NOT v_system THEN
      IF NEW.items IS DISTINCT FROM OLD.items OR NEW.sections IS DISTINCT FROM OLD.sections
         OR NEW.client_id IS DISTINCT FROM OLD.client_id OR NEW.currency IS DISTINCT FROM OLD.currency
         OR NEW.discount_type IS DISTINCT FROM OLD.discount_type OR NEW.discount_value IS DISTINCT FROM OLD.discount_value
         OR NEW.tax_enabled IS DISTINCT FROM OLD.tax_enabled OR NEW.tax_rate IS DISTINCT FROM OLD.tax_rate
         OR NEW.issue_date IS DISTINCT FROM OLD.issue_date OR NEW.title IS DISTINCT FROM OLD.title
         OR NEW.introduction IS DISTINCT FROM OLD.introduction OR NEW.terms IS DISTINCT FROM OLD.terms
         OR NEW.notes IS DISTINCT FROM OLD.notes OR NEW.template IS DISTINCT FROM OLD.template THEN
        IF OLD.status = 'approved' THEN
          RAISE EXCEPTION 'This document has been approved. Return it to draft before changing its content.';
        END IF;
        RAISE EXCEPTION 'Issued documents cannot be edited. Cancel it and create a replacement, or issue a credit note.';
      END IF;
    END IF;

    -- Status transitions.
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      v_allowed := CASE OLD.status
        WHEN 'draft'            THEN ARRAY['pending_approval', 'approved', 'issued', 'cancelled']
        WHEN 'pending_approval' THEN ARRAY['draft', 'approved', 'cancelled']
        WHEN 'approved'         THEN ARRAY['draft', 'issued', 'cancelled']
        WHEN 'issued'           THEN ARRAY['sent', 'overdue', 'cancelled', 'archived']
        WHEN 'sent'             THEN ARRAY['viewed', 'overdue', 'cancelled', 'archived']
        WHEN 'viewed'           THEN ARRAY['overdue', 'cancelled', 'archived']
        WHEN 'partially_paid'   THEN ARRAY['overdue', 'archived']
        WHEN 'paid'             THEN ARRAY['archived']
        WHEN 'overdue'          THEN ARRAY['cancelled', 'archived']
        WHEN 'cancelled'        THEN ARRAY['archived']
        ELSE ARRAY[]::TEXT[] END;
      IF NOT v_system AND NOT (NEW.status = ANY (v_allowed)) THEN
        RAISE EXCEPTION 'A % document cannot be changed to %.', replace(OLD.status, '_', ' '), replace(NEW.status, '_', ' ');
      END IF;
      IF NOT v_system AND NEW.status IN ('partially_paid', 'paid') THEN
        RAISE EXCEPTION 'Payment statuses are set automatically when payments are recorded.';
      END IF;
      IF NEW.status = 'approved' AND NOT v_system AND v_role NOT IN ('superadmin', 'admin') THEN
        RAISE EXCEPTION 'Only an administrator can approve documents.' USING ERRCODE = '42501';
      END IF;
      IF NEW.status = 'cancelled' AND OLD.amount_paid > 0 THEN
        RAISE EXCEPTION 'This document has payments recorded. Void the payments first, or issue a credit note.';
      END IF;
      IF NEW.status = 'cancelled' AND NOT v_system AND length(trim(COALESCE(NEW.cancel_reason, ''))) = 0 THEN
        RAISE EXCEPTION 'Give a reason for cancelling.';
      END IF;
      IF NEW.status = 'approved' THEN NEW.approved_by := auth.uid(); NEW.approved_at := NOW(); END IF;
      IF NEW.status = 'draft' THEN NEW.approved_by := NULL; NEW.approved_at := NULL; END IF;
      IF NEW.status = 'issued' AND OLD.issued_at IS NULL THEN NEW.issued_at := NOW(); END IF;
      IF NEW.status = 'sent' AND NEW.sent_at IS NULL THEN NEW.sent_at := NOW(); END IF;
      IF NEW.status = 'cancelled' THEN NEW.cancelled_at := NOW(); END IF;
      IF NEW.status = 'archived' THEN NEW.archived_at := NOW(); END IF;
    ELSE
      NEW.approved_by := OLD.approved_by; NEW.approved_at := OLD.approved_at;
      NEW.issued_at := OLD.issued_at; NEW.sent_at := OLD.sent_at;
      NEW.cancelled_at := OLD.cancelled_at; NEW.archived_at := OLD.archived_at;
    END IF;
  END IF;

  -- Issuing requires a client for financial documents.
  IF NEW.status = 'issued' AND (TG_OP = 'INSERT' OR OLD.status <> 'issued') AND t.is_financial
     AND t.code NOT IN ('purchase_order') AND NEW.client_id IS NULL THEN
    RAISE EXCEPTION 'Choose a client before issuing this document.';
  END IF;

  -- Client details: live while editable, frozen afterwards.
  IF NEW.status IN ('draft', 'pending_approval') OR (TG_OP = 'UPDATE' AND OLD.status IN ('draft', 'pending_approval')) THEN
    IF NEW.client_id IS NULL THEN
      NEW.client_snapshot := '{}'::jsonb;
    ELSE
      SELECT * INTO c FROM public.clients WHERE id = NEW.client_id;
      NEW.client_snapshot := jsonb_strip_nulls(jsonb_build_object(
        'name', c.name, 'contact_person', c.contact_person, 'email', c.email, 'phone', c.phone,
        'address', c.address, 'city', c.city, 'country', c.country, 'tax_number', c.tax_number, 'reference', c.reference));
    END IF;
  END IF;

  -- Items and totals (only meaningful for financial types, always computed).
  IF jsonb_array_length(NEW.items) > 200 THEN RAISE EXCEPTION 'A document can have at most 200 lines.'; END IF;
  FOR v_item IN SELECT * FROM jsonb_array_elements(NEW.items) LOOP
    IF jsonb_typeof(v_item) <> 'object' OR length(trim(COALESCE(v_item->>'description', ''))) = 0 THEN
      RAISE EXCEPTION 'Every line needs a description.';
    END IF;
    BEGIN
      v_qty := COALESCE(NULLIF(v_item->>'quantity', '')::NUMERIC, 0);
      v_price := COALESCE(NULLIF(v_item->>'unit_price', '')::NUMERIC, 0);
    EXCEPTION WHEN others THEN
      RAISE EXCEPTION 'Quantities and prices must be numbers.';
    END;
    IF v_qty < 0 OR v_price < 0 THEN RAISE EXCEPTION 'Quantities and prices cannot be negative.'; END IF;
    IF v_qty > 1000000000 OR v_price > 1000000000000 THEN RAISE EXCEPTION 'A quantity or price is too large.'; END IF;
    v_line := round(v_qty * v_price, 2);
    v_sub := v_sub + v_line;
    v_items := v_items || jsonb_build_object(
      'description', left(trim(v_item->>'description'), 500),
      'details', NULLIF(left(COALESCE(v_item->>'details', ''), 2000), ''),
      'quantity', v_qty, 'unit', NULLIF(left(COALESCE(v_item->>'unit', ''), 20), ''),
      'unit_price', v_price, 'line_total', v_line);
  END LOOP;
  NEW.items := v_items;
  IF NOT t.is_financial THEN
    NEW.items := '[]'::jsonb; v_sub := 0; NEW.discount_type := 'none'; NEW.tax_enabled := FALSE;
  END IF;

  v_disc := CASE NEW.discount_type
              WHEN 'percent' THEN round(v_sub * LEAST(NEW.discount_value, 100) / 100, 2)
              WHEN 'amount'  THEN LEAST(NEW.discount_value, v_sub)
              ELSE 0 END;
  -- Tax only when the company has switched it on in the business profile.
  IF NEW.tax_enabled AND NOT COALESCE(bp.tax_enabled, FALSE) THEN
    RAISE EXCEPTION 'Tax is not configured. Turn it on in Business profile first.';
  END IF;
  v_tax := CASE WHEN NEW.tax_enabled THEN round((v_sub - v_disc) * NEW.tax_rate / 100, 2) ELSE 0 END;
  IF NOT NEW.tax_enabled THEN NEW.tax_rate := 0; END IF;
  IF NEW.tax_enabled AND NEW.tax_label IS NULL THEN NEW.tax_label := COALESCE(bp.tax_label, 'Tax'); END IF;

  NEW.subtotal := v_sub;
  NEW.discount_total := v_disc;
  NEW.tax_total := v_tax;
  NEW.total := v_sub - v_disc + v_tax;
  NEW.balance := CASE WHEN t.accepts_payments THEN NEW.total - NEW.amount_paid ELSE 0 END;
  IF jsonb_array_length(NEW.sections) > 60 THEN RAISE EXCEPTION 'Too many sections.'; END IF;
  NEW.updated_by := auth.uid();
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_documents_before_write ON public.documents;
CREATE TRIGGER trg_documents_before_write BEFORE INSERT OR UPDATE ON public.documents
FOR EACH ROW EXECUTE FUNCTION public.documents_before_write();

-- Per-document history.
CREATE TABLE IF NOT EXISTS public.document_events (
    id BIGSERIAL PRIMARY KEY,
    document_id UUID NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
    event VARCHAR(40) NOT NULL,
    from_status VARCHAR(20),
    to_status VARCHAR(20),
    detail TEXT,
    actor_id UUID,
    actor_name VARCHAR(200),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_document_events_doc ON public.document_events (document_id, created_at DESC);
ALTER TABLE public.document_events ENABLE ROW LEVEL SECURITY;
REVOKE INSERT, UPDATE, DELETE ON public.document_events FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.documents_after_write()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_label TEXT;
BEGIN
  SELECT label INTO v_label FROM public.document_types WHERE code = NEW.type_code;
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.document_events (document_id, event, to_status, actor_id, actor_name)
    VALUES (NEW.id, 'created', NEW.status, auth.uid(), public.actor_name());
    IF NEW.client_id IS NOT NULL THEN
      INSERT INTO public.client_activities (client_id, engagement_id, kind, body, created_by, created_by_name)
      VALUES (NEW.client_id, NEW.engagement_id, 'document', format('%s %s created', v_label, NEW.number), auth.uid(), public.actor_name());
    END IF;
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.document_events (document_id, event, from_status, to_status, detail, actor_id, actor_name)
    VALUES (NEW.id, 'status', OLD.status, NEW.status,
            CASE WHEN NEW.status = 'cancelled' THEN NEW.cancel_reason END, auth.uid(), public.actor_name());
    IF NEW.client_id IS NOT NULL AND NEW.status IN ('issued', 'approved', 'paid', 'cancelled') THEN
      INSERT INTO public.client_activities (client_id, engagement_id, kind, body, created_by, created_by_name)
      VALUES (NEW.client_id, NEW.engagement_id, 'document',
              format('%s %s %s', v_label, NEW.number, replace(NEW.status, '_', ' ')), auth.uid(), public.actor_name());
    END IF;
  ELSIF NEW.updated_at IS DISTINCT FROM OLD.updated_at AND NEW.status IN ('draft', 'pending_approval') THEN
    -- Collapse edit events: one per actor per 10 minutes.
    IF NOT EXISTS (SELECT 1 FROM public.document_events
                    WHERE document_id = NEW.id AND event = 'edited' AND actor_id IS NOT DISTINCT FROM auth.uid()
                      AND created_at > NOW() - INTERVAL '10 minutes') THEN
      INSERT INTO public.document_events (document_id, event, actor_id, actor_name)
      VALUES (NEW.id, 'edited', auth.uid(), public.actor_name());
    END IF;
  END IF;
  RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS trg_documents_after_write ON public.documents;
CREATE TRIGGER trg_documents_after_write AFTER INSERT OR UPDATE ON public.documents
FOR EACH ROW EXECUTE FUNCTION public.documents_after_write();

DROP POLICY IF EXISTS "Finance and project leads read documents" ON public.documents;
CREATE POLICY "Finance and project leads read documents" ON public.documents
FOR SELECT TO authenticated USING ((SELECT public.is_finance()) OR (SELECT public.is_project_lead()));
DROP POLICY IF EXISTS "Authorised roles create documents" ON public.documents;
CREATE POLICY "Authorised roles create documents" ON public.documents
FOR INSERT TO authenticated WITH CHECK (public.can_write_document(type_code));
DROP POLICY IF EXISTS "Authorised roles edit documents" ON public.documents;
CREATE POLICY "Authorised roles edit documents" ON public.documents
FOR UPDATE TO authenticated USING (public.can_write_document(type_code)) WITH CHECK (public.can_write_document(type_code));
DROP POLICY IF EXISTS "Managers delete draft documents" ON public.documents;
CREATE POLICY "Managers delete draft documents" ON public.documents
FOR DELETE TO authenticated USING ((SELECT public.is_manager()) AND status = 'draft');
GRANT SELECT, INSERT, UPDATE, DELETE ON public.documents TO authenticated;

DROP POLICY IF EXISTS "Document readers read history" ON public.document_events;
CREATE POLICY "Document readers read history" ON public.document_events
FOR SELECT TO authenticated USING ((SELECT public.is_finance()) OR (SELECT public.is_project_lead()));
GRANT SELECT ON public.document_events TO authenticated;

-- Marks unpaid, past-due payable documents as overdue. Safe to call often.
CREATE OR REPLACE FUNCTION public.mark_overdue_documents()
RETURNS INT LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_n INT;
BEGIN
  IF NOT public.is_finance() AND current_user NOT IN ('postgres', 'service_role') THEN
    RAISE EXCEPTION 'Not allowed.' USING ERRCODE = '42501';
  END IF;
  PERFORM set_config('kjt.system', 'on', true);
  UPDATE public.documents d SET status = 'overdue'
   WHERE d.status IN ('issued', 'sent', 'viewed', 'partially_paid')
     AND d.due_date IS NOT NULL AND d.due_date < (NOW() AT TIME ZONE 'Africa/Kampala')::DATE
     AND d.balance > 0
     AND EXISTS (SELECT 1 FROM public.document_types t WHERE t.code = d.type_code AND t.accepts_payments);
  GET DIAGNOSTICS v_n = ROW_COUNT;
  PERFORM set_config('kjt.system', 'off', true);
  RETURN v_n;
END;
$$;
REVOKE ALL ON FUNCTION public.mark_overdue_documents() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_overdue_documents() TO authenticated, service_role;

-- =====================================================================
-- 7. PAYMENTS AND RECEIPTS
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id UUID NOT NULL REFERENCES public.documents(id) ON DELETE RESTRICT,
    amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
    currency CHAR(3) NOT NULL,
    paid_on DATE NOT NULL,
    method VARCHAR(20) NOT NULL CHECK (method IN ('cash', 'bank_transfer', 'mobile_money', 'cheque', 'card', 'other')),
    reference VARCHAR(120),
    notes TEXT,
    receipt_id UUID REFERENCES public.documents(id) ON DELETE SET NULL,
    recorded_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    recorded_by_name VARCHAR(200),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    voided_at TIMESTAMPTZ,
    voided_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    void_reason TEXT
);
CREATE INDEX IF NOT EXISTS idx_payments_document ON public.payments (document_id);
CREATE INDEX IF NOT EXISTS idx_payments_paid_on ON public.payments (paid_on DESC);
CREATE INDEX IF NOT EXISTS idx_payments_receipt ON public.payments (receipt_id);
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
REVOKE INSERT, UPDATE, DELETE ON public.payments FROM anon, authenticated;

DROP POLICY IF EXISTS "Finance reads payments" ON public.payments;
CREATE POLICY "Finance reads payments" ON public.payments
FOR SELECT TO authenticated USING ((SELECT public.is_finance()) OR (SELECT public.is_project_lead()));
GRANT SELECT ON public.payments TO authenticated;

-- Recomputes amount paid, balance and payment status of a document.
CREATE OR REPLACE FUNCTION public.refresh_document_payments(p_document UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  d public.documents%ROWTYPE;
  v_paid NUMERIC;
  v_status TEXT;
BEGIN
  SELECT * INTO d FROM public.documents WHERE id = p_document FOR UPDATE;
  SELECT COALESCE(SUM(amount), 0) INTO v_paid FROM public.payments WHERE document_id = p_document AND voided_at IS NULL;
  v_status := CASE
    WHEN v_paid >= d.total AND d.total > 0 THEN 'paid'
    WHEN v_paid > 0 THEN CASE WHEN d.due_date IS NOT NULL AND d.due_date < (NOW() AT TIME ZONE 'Africa/Kampala')::DATE THEN 'overdue' ELSE 'partially_paid' END
    WHEN d.status IN ('paid', 'partially_paid') THEN
      CASE WHEN d.due_date IS NOT NULL AND d.due_date < (NOW() AT TIME ZONE 'Africa/Kampala')::DATE THEN 'overdue'
           WHEN d.first_viewed_at IS NOT NULL THEN 'viewed'
           WHEN d.sent_at IS NOT NULL THEN 'sent' ELSE 'issued' END
    ELSE d.status END;
  PERFORM set_config('kjt.system', 'on', true);
  UPDATE public.documents
     SET amount_paid = v_paid, status = v_status,
         paid_at = CASE WHEN v_status = 'paid' THEN COALESCE(paid_at, NOW()) ELSE NULL END
   WHERE id = p_document;
  PERFORM set_config('kjt.system', 'off', true);
END;
$$;
REVOKE ALL ON FUNCTION public.refresh_document_payments(UUID) FROM PUBLIC, anon, authenticated;

-- Records a payment against an issued invoice and (optionally) issues a
-- numbered receipt in the same transaction.
CREATE OR REPLACE FUNCTION public.record_payment(
  p_document UUID, p_amount NUMERIC, p_paid_on DATE, p_method TEXT,
  p_reference TEXT DEFAULT NULL, p_notes TEXT DEFAULT NULL, p_issue_receipt BOOLEAN DEFAULT TRUE)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  d public.documents%ROWTYPE;
  t public.document_types%ROWTYPE;
  v_payment UUID;
  v_receipt public.documents%ROWTYPE;
  v_method_label TEXT;
BEGIN
  IF NOT public.is_finance() THEN
    RAISE EXCEPTION 'Only finance staff and administrators can record payments.' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO d FROM public.documents WHERE id = p_document FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Document not found.' USING ERRCODE = 'P0002'; END IF;
  SELECT * INTO t FROM public.document_types WHERE code = d.type_code;
  IF NOT t.accepts_payments THEN RAISE EXCEPTION 'Payments can only be recorded against invoices.'; END IF;
  IF d.status NOT IN ('issued', 'sent', 'viewed', 'partially_paid', 'overdue') THEN
    RAISE EXCEPTION 'Issue the invoice before recording payments (current status: %).', replace(d.status, '_', ' ');
  END IF;
  IF p_amount IS NULL OR p_amount <= 0 THEN RAISE EXCEPTION 'Enter an amount greater than zero.'; END IF;
  p_amount := round(p_amount, 2);
  IF p_amount > d.balance THEN
    RAISE EXCEPTION 'The amount is more than the outstanding balance (% %).', d.currency, to_char(d.balance, 'FM999,999,999,990.00');
  END IF;
  IF p_paid_on IS NULL OR p_paid_on > (NOW() AT TIME ZONE 'Africa/Kampala')::DATE + 1 THEN
    RAISE EXCEPTION 'Enter the date the payment was received (it cannot be in the future).';
  END IF;
  IF p_method NOT IN ('cash', 'bank_transfer', 'mobile_money', 'cheque', 'card', 'other') THEN
    RAISE EXCEPTION 'Choose a payment method.';
  END IF;

  INSERT INTO public.payments (document_id, amount, currency, paid_on, method, reference, notes, recorded_by, recorded_by_name)
  VALUES (p_document, p_amount, d.currency, p_paid_on, p_method, NULLIF(left(trim(p_reference), 120), ''),
          NULLIF(left(trim(p_notes), 2000), ''), auth.uid(), public.actor_name())
  RETURNING id INTO v_payment;

  PERFORM public.refresh_document_payments(p_document);

  IF p_issue_receipt THEN
    v_method_label := initcap(replace(p_method, '_', ' '));
    PERFORM set_config('kjt.system', 'on', true);
    INSERT INTO public.documents (type_code, title, status, template, client_id, client_snapshot, engagement_id, related_document_id,
                                  issue_date, currency, items, notes, meta)
    VALUES ('receipt', 'Payment receipt', 'issued', 'financial', d.client_id, d.client_snapshot, d.engagement_id, d.id,
            p_paid_on, d.currency,
            jsonb_build_array(jsonb_build_object('description', format('Payment received for %s', d.number),
                              'details', NULLIF(concat_ws(' · ', v_method_label, NULLIF(trim(p_reference), '')), ''),
                              'quantity', 1, 'unit_price', p_amount)),
            NULLIF(trim(p_notes), ''),
            jsonb_build_object('payment_id', v_payment, 'method', p_method, 'reference', NULLIF(trim(p_reference), ''),
                               'invoice_number', d.number, 'invoice_total', d.total,
                               'balance_after', (SELECT balance FROM public.documents WHERE id = d.id)))
    RETURNING * INTO v_receipt;
    PERFORM set_config('kjt.system', 'off', true);
    UPDATE public.payments SET receipt_id = v_receipt.id WHERE id = v_payment;
  END IF;

  INSERT INTO public.document_events (document_id, event, detail, actor_id, actor_name)
  VALUES (p_document, 'payment', format('%s %s received (%s)%s', d.currency, to_char(p_amount, 'FM999,999,999,990.00'),
          initcap(replace(p_method, '_', ' ')), CASE WHEN v_receipt.id IS NOT NULL THEN ' — receipt ' || v_receipt.number ELSE '' END),
          auth.uid(), public.actor_name());
  IF d.client_id IS NOT NULL THEN
    INSERT INTO public.client_activities (client_id, engagement_id, kind, body, created_by, created_by_name)
    VALUES (d.client_id, d.engagement_id, 'payment',
            format('Payment of %s %s recorded against %s', d.currency, to_char(p_amount, 'FM999,999,999,990.00'), d.number),
            auth.uid(), public.actor_name());
  END IF;

  RETURN jsonb_build_object('payment_id', v_payment, 'receipt_id', v_receipt.id, 'receipt_number', v_receipt.number);
END;
$$;

CREATE OR REPLACE FUNCTION public.void_payment(p_payment UUID, p_reason TEXT)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p public.payments%ROWTYPE;
BEGIN
  IF NOT public.is_finance() THEN
    RAISE EXCEPTION 'Only finance staff and administrators can void payments.' USING ERRCODE = '42501';
  END IF;
  IF length(trim(COALESCE(p_reason, ''))) < 3 THEN RAISE EXCEPTION 'Give a reason for voiding this payment.'; END IF;
  SELECT * INTO p FROM public.payments WHERE id = p_payment FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Payment not found.' USING ERRCODE = 'P0002'; END IF;
  IF p.voided_at IS NOT NULL THEN RAISE EXCEPTION 'This payment is already void.'; END IF;
  UPDATE public.payments SET voided_at = NOW(), voided_by = auth.uid(), void_reason = left(trim(p_reason), 500) WHERE id = p_payment;
  IF p.receipt_id IS NOT NULL THEN
    PERFORM set_config('kjt.system', 'on', true);
    UPDATE public.documents SET status = 'cancelled', cancel_reason = 'Payment voided: ' || left(trim(p_reason), 500)
     WHERE id = p.receipt_id AND status <> 'cancelled';
    PERFORM set_config('kjt.system', 'off', true);
  END IF;
  PERFORM public.refresh_document_payments(p.document_id);
  INSERT INTO public.document_events (document_id, event, detail, actor_id, actor_name)
  VALUES (p.document_id, 'payment_voided', format('%s %s voided: %s', p.currency, to_char(p.amount, 'FM999,999,999,990.00'), left(trim(p_reason), 500)),
          auth.uid(), public.actor_name());
END;
$$;
REVOKE ALL ON FUNCTION public.record_payment(UUID, NUMERIC, DATE, TEXT, TEXT, TEXT, BOOLEAN), public.void_payment(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_payment(UUID, NUMERIC, DATE, TEXT, TEXT, TEXT, BOOLEAN), public.void_payment(UUID, TEXT) TO authenticated;

-- =====================================================================
-- 8. SECURE SHARING — random 256-bit token, only its SHA-256 is stored
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.document_shares (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id UUID NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    channel VARCHAR(10) NOT NULL DEFAULT 'link' CHECK (channel IN ('link', 'email')),
    recipient_email VARCHAR(254),
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ,
    revoked_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    view_count INT NOT NULL DEFAULT 0,
    last_viewed_at TIMESTAMPTZ,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_by_name VARCHAR(200),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_document_shares_doc ON public.document_shares (document_id);
ALTER TABLE public.document_shares ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.document_shares FROM anon, authenticated;  -- token_hash is never readable
DROP POLICY IF EXISTS "Document readers see shares" ON public.document_shares;
CREATE POLICY "Document readers see shares" ON public.document_shares
FOR SELECT TO authenticated USING ((SELECT public.is_finance()) OR (SELECT public.is_project_lead()));
GRANT SELECT (id, document_id, channel, recipient_email, expires_at, revoked_at, view_count, last_viewed_at, created_by_name, created_at)
  ON public.document_shares TO authenticated;

-- Returns the raw token ONCE. Moves an issued document to "sent".
CREATE OR REPLACE FUNCTION public.create_document_share(p_document UUID, p_days INT DEFAULT 14, p_channel TEXT DEFAULT 'link', p_recipient TEXT DEFAULT NULL)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE
  d public.documents%ROWTYPE;
  v_token TEXT;
  v_id UUID;
  v_expires TIMESTAMPTZ;
BEGIN
  SELECT * INTO d FROM public.documents WHERE id = p_document;
  IF NOT FOUND THEN RAISE EXCEPTION 'Document not found.' USING ERRCODE = 'P0002'; END IF;
  IF NOT public.can_write_document(d.type_code) THEN
    RAISE EXCEPTION 'You are not allowed to share this document.' USING ERRCODE = '42501';
  END IF;
  IF d.status IN ('draft', 'pending_approval', 'approved', 'cancelled', 'archived') THEN
    RAISE EXCEPTION 'Only issued documents can be shared (current status: %).', replace(d.status, '_', ' ');
  END IF;
  IF p_days IS NULL OR p_days < 1 OR p_days > 90 THEN RAISE EXCEPTION 'Links can last between 1 and 90 days.'; END IF;
  IF p_channel NOT IN ('link', 'email') THEN RAISE EXCEPTION 'Unknown channel.'; END IF;
  IF p_recipient IS NOT NULL AND p_recipient !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN RAISE EXCEPTION 'Enter a valid email address.'; END IF;

  v_token := translate(encode(gen_random_bytes(32), 'base64'), '+/=', '-_');
  v_expires := NOW() + make_interval(days => p_days);
  INSERT INTO public.document_shares (document_id, token_hash, channel, recipient_email, expires_at, created_by, created_by_name)
  VALUES (p_document, encode(digest(v_token, 'sha256'), 'hex'), p_channel, lower(p_recipient), v_expires, auth.uid(), public.actor_name())
  RETURNING id INTO v_id;

  IF d.status = 'issued' THEN
    UPDATE public.documents SET status = 'sent' WHERE id = p_document;
  END IF;
  INSERT INTO public.document_events (document_id, event, detail, actor_id, actor_name)
  VALUES (p_document, 'shared', format('%s link created, expires %s%s',
          CASE p_channel WHEN 'email' THEN 'Email' ELSE 'Share' END, to_char(v_expires AT TIME ZONE 'Africa/Kampala', 'DD Mon YYYY'),
          CASE WHEN p_recipient IS NOT NULL THEN ' — sent to ' || lower(p_recipient) ELSE '' END),
          auth.uid(), public.actor_name());
  RETURN jsonb_build_object('share_id', v_id, 'token', v_token, 'expires_at', v_expires);
END;
$$;

CREATE OR REPLACE FUNCTION public.revoke_document_share(p_share UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE s public.document_shares%ROWTYPE; v_type TEXT;
BEGIN
  SELECT * INTO s FROM public.document_shares WHERE id = p_share FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Link not found.' USING ERRCODE = 'P0002'; END IF;
  SELECT type_code INTO v_type FROM public.documents WHERE id = s.document_id;
  IF NOT public.can_write_document(v_type) THEN RAISE EXCEPTION 'Not allowed.' USING ERRCODE = '42501'; END IF;
  IF s.revoked_at IS NOT NULL THEN RETURN; END IF;
  UPDATE public.document_shares SET revoked_at = NOW(), revoked_by = auth.uid() WHERE id = p_share;
  INSERT INTO public.document_events (document_id, event, detail, actor_id, actor_name)
  VALUES (s.document_id, 'share_revoked', 'Share link revoked', auth.uid(), public.actor_name());
END;
$$;
REVOKE ALL ON FUNCTION public.create_document_share(UUID, INT, TEXT, TEXT), public.revoke_document_share(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_document_share(UUID, INT, TEXT, TEXT), public.revoke_document_share(UUID) TO authenticated;

-- PUBLIC: open a shared document by token. Returns NULL for unknown,
-- expired or revoked links (no difference is revealed).
CREATE OR REPLACE FUNCTION public.get_shared_document(p_token TEXT)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE
  s public.document_shares%ROWTYPE;
  d public.documents%ROWTYPE;
  bp public.business_profile%ROWTYPE;
  t public.document_types%ROWTYPE;
BEGIN
  IF p_token IS NULL OR length(p_token) < 40 OR length(p_token) > 64 THEN RETURN NULL; END IF;
  SELECT * INTO s FROM public.document_shares
   WHERE token_hash = encode(digest(p_token, 'sha256'), 'hex') AND revoked_at IS NULL AND expires_at > NOW();
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT * INTO d FROM public.documents WHERE id = s.document_id;
  IF d.status IN ('draft', 'pending_approval', 'approved', 'archived') THEN RETURN NULL; END IF;
  SELECT * INTO bp FROM public.business_profile WHERE id = 1;
  SELECT * INTO t FROM public.document_types WHERE code = d.type_code;

  UPDATE public.document_shares SET view_count = view_count + 1, last_viewed_at = NOW() WHERE id = s.id;
  IF d.first_viewed_at IS NULL OR d.status IN ('issued', 'sent') THEN
    PERFORM set_config('kjt.system', 'on', true);
    UPDATE public.documents
       SET first_viewed_at = COALESCE(first_viewed_at, NOW()),
           status = CASE WHEN status IN ('issued', 'sent') THEN 'viewed' ELSE status END
     WHERE id = d.id;
    PERFORM set_config('kjt.system', 'off', true);
    IF d.first_viewed_at IS NULL THEN
      INSERT INTO public.document_events (document_id, event, detail, actor_name)
      VALUES (d.id, 'viewed', 'Opened by the client through a share link', 'Client');
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'document', jsonb_build_object(
      'number', d.number, 'title', d.title, 'status', d.status, 'template', d.template, 'type_code', d.type_code,
      'type_label', t.label, 'is_financial', t.is_financial, 'accepts_payments', t.accepts_payments,
      'client', d.client_snapshot, 'issue_date', d.issue_date, 'due_date', d.due_date, 'valid_until', d.valid_until,
      'currency', d.currency, 'items', d.items, 'sections', d.sections, 'discount_type', d.discount_type,
      'discount_value', d.discount_value, 'tax_enabled', d.tax_enabled, 'tax_label', d.tax_label, 'tax_rate', d.tax_rate,
      'subtotal', d.subtotal, 'discount_total', d.discount_total, 'tax_total', d.tax_total, 'total', d.total,
      'amount_paid', d.amount_paid, 'balance', d.balance, 'introduction', d.introduction, 'notes', d.notes, 'terms', d.terms,
      'signatory_name', d.signatory_name, 'signatory_title', d.signatory_title,
      'meta', d.meta - 'payment_id'),
    'company', jsonb_build_object(
      'company_name', bp.company_name, 'tagline', bp.tagline, 'logo_url', bp.logo_url, 'address', bp.address,
      'phone', bp.phone, 'email', bp.email, 'website', bp.website, 'registration_number', bp.registration_number,
      'tax_number', bp.tax_number, 'bank_details', bp.bank_details, 'mobile_money_details', bp.mobile_money_details,
      'footer_text', bp.footer_text, 'brand_color', bp.brand_color, 'accent_color', bp.accent_color,
      'signatory_name', bp.signatory_name, 'signatory_title', bp.signatory_title),
    'expires_at', s.expires_at);
END;
$$;
REVOKE ALL ON FUNCTION public.get_shared_document(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_shared_document(TEXT) TO anon, authenticated;

-- =====================================================================
-- 9. PRODUCTS / SOLUTIONS (public website)
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(120) NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    name VARCHAR(120) NOT NULL,
    tagline VARCHAR(200),
    summary TEXT,
    description TEXT,                      -- Markdown
    category VARCHAR(80),
    audience VARCHAR(200),
    features JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(features) = 'array'),
    image_url TEXT,
    logo_url TEXT,
    website_url TEXT CHECK (website_url IS NULL OR website_url ~ '^https://'),
    cta_label VARCHAR(60),
    status VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
    is_featured BOOLEAN NOT NULL DEFAULT FALSE,
    sort_order INT NOT NULL DEFAULT 100,
    seo_title VARCHAR(70),
    seo_description VARCHAR(170),
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
DROP TRIGGER IF EXISTS trg_products_touch ON public.products;
CREATE TRIGGER trg_products_touch BEFORE UPDATE ON public.products
FOR EACH ROW EXECUTE FUNCTION public.cms_touch_updated_at();

DROP POLICY IF EXISTS "Public reads published products" ON public.products;
CREATE POLICY "Public reads published products" ON public.products
FOR SELECT TO anon, authenticated USING (status = 'published' AND deleted_at IS NULL);
DROP POLICY IF EXISTS "Content team manages products" ON public.products;
CREATE POLICY "Content team manages products" ON public.products
FOR ALL TO authenticated USING ((SELECT public.is_admin())) WITH CHECK ((SELECT public.is_admin()));
GRANT SELECT ON public.products TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.products TO authenticated;

-- Skulora — KJT product. Only facts supplied by KJT are used; edit the
-- description in CMS → Website → Solutions.
INSERT INTO public.products (slug, name, tagline, summary, category, status, is_featured, sort_order, cta_label)
VALUES ('skulora', 'Skulora', 'A KJT TECHNOLOGIES product',
        'Skulora is a software product developed by KJT TECHNOLOGIES. Contact us to arrange a demonstration and to discuss how it can work for your organisation.',
        'Product', 'published', TRUE, 10, 'Request a demonstration')
ON CONFLICT (slug) DO NOTHING;

-- Website contact form: organisation and preferred contact method (additive;
-- existing enquiries keep NULL / 'email'). The API falls back gracefully
-- until this migration has been applied.
ALTER TABLE public.contact_enquiries ADD COLUMN IF NOT EXISTS organisation TEXT;
ALTER TABLE public.contact_enquiries ADD COLUMN IF NOT EXISTS preferred_contact TEXT;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'contact_enquiries_preferred_contact_check') THEN
    ALTER TABLE public.contact_enquiries ADD CONSTRAINT contact_enquiries_preferred_contact_check
      CHECK (preferred_contact IS NULL OR preferred_contact IN ('email', 'phone', 'whatsapp'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'contact_enquiries_organisation_len') THEN
    ALTER TABLE public.contact_enquiries ADD CONSTRAINT contact_enquiries_organisation_len
      CHECK (organisation IS NULL OR char_length(organisation) <= 200);
  END IF;
END $$;

-- =====================================================================
-- 10. ACTIVITY LOG HOOKS (reuse the CMS v2 trigger function)
-- =====================================================================
DROP TRIGGER IF EXISTS trg_log_clients ON public.clients;
CREATE TRIGGER trg_log_clients AFTER INSERT OR DELETE OR UPDATE OF name, status, deleted_at ON public.clients
FOR EACH ROW EXECUTE FUNCTION public.cms_log_activity('client');
DROP TRIGGER IF EXISTS trg_log_engagements ON public.engagements;
CREATE TRIGGER trg_log_engagements AFTER INSERT OR DELETE OR UPDATE OF stage, status, deleted_at ON public.engagements
FOR EACH ROW EXECUTE FUNCTION public.cms_log_activity('engagement');
DROP TRIGGER IF EXISTS trg_log_documents ON public.documents;
CREATE TRIGGER trg_log_documents AFTER INSERT OR DELETE OR UPDATE OF status ON public.documents
FOR EACH ROW EXECUTE FUNCTION public.cms_log_activity('document');
DROP TRIGGER IF EXISTS trg_log_products ON public.products;
CREATE TRIGGER trg_log_products AFTER INSERT OR DELETE OR UPDATE ON public.products
FOR EACH ROW EXECUTE FUNCTION public.cms_log_activity('product');
DROP TRIGGER IF EXISTS trg_log_business_profile ON public.business_profile;
CREATE TRIGGER trg_log_business_profile AFTER UPDATE ON public.business_profile
FOR EACH ROW EXECUTE FUNCTION public.cms_log_activity('business_profile');

-- Activity log readable by managers (everything) and content editors
-- (content only), as before; finance/project leads see business entities.
DROP POLICY IF EXISTS "CMS admins view activity" ON public.activity_log;
CREATE POLICY "CMS admins view activity" ON public.activity_log FOR SELECT TO authenticated
USING ((SELECT public.is_manager())
    OR ((SELECT public.is_admin()) AND entity_type IN ('project', 'article', 'media', 'website_content', 'faq', 'product'))
    OR (((SELECT public.is_finance()) OR (SELECT public.is_project_lead())) AND entity_type IN ('client', 'engagement', 'document')));

-- Trigger-only functions are not API endpoints.
REVOKE EXECUTE ON FUNCTION public.clients_before_write(), public.engagements_before_write(), public.engagements_after_write(),
  public.tasks_before_write(), public.client_activities_before_insert(), public.documents_before_write(),
  public.documents_after_write(), public.document_types_guard() FROM PUBLIC, anon, authenticated;

-- Supabase-managed helper flagged by the security advisor (if present).
DO $$
BEGIN
  IF to_regprocedure('public.rls_auto_enable()') IS NOT NULL THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated';
  END IF;
END $$;

-- service_role (server functions) full access to the new tables.
GRANT SELECT, INSERT, UPDATE, DELETE ON public.business_profile, public.document_types, public.clients, public.workflow_stages,
  public.engagements, public.tasks, public.client_activities, public.documents, public.document_events, public.payments,
  public.document_shares, public.products, public.kjt_sequences TO service_role;

-- =====================================================================
-- END — Business & Document Management Centre v1
-- =====================================================================
