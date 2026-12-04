-- =====================================================================
-- KJT TECHNOLOGIES — CMS v2 MIGRATION
-- Projects / Portfolio, central Media Library, Contact Enquiries,
-- Website Content, FAQs, Newsletter Campaigns, Activity Log,
-- and administrator-only Row Level Security.
-- =====================================================================
-- SAFE TO RUN MORE THAN ONCE (idempotent).
--   * Never drops a table, never deletes or rewrites existing rows.
--   * Only ADDS tables, columns, indexes, functions, triggers and policies.
--   * Existing "any signed-in user can edit" policies are tightened to
--     "administrators only" ONLY if at least one administrator already
--     exists in public.admin_profiles — so this script cannot lock you out.
--
-- HOW TO RUN
--   1. Run supabase/migration_newsletter.sql first (if not already run).
--   2. Supabase Dashboard → SQL Editor → New query → paste this file → Run.
--   3. Make sure your login has a row in public.admin_profiles:
--
--      INSERT INTO public.admin_profiles (id, email, full_name, role)
--      SELECT id, email, 'KJT Administrator', 'superadmin'
--      FROM auth.users WHERE email = 'you@yourdomain.com'
--      ON CONFLICT (id) DO NOTHING;
--
--   4. Run this file again after adding the first administrator so the
--      hardening step in Section 12 is applied.
--
-- ROLES (public.admin_profiles.role)
--   superadmin, admin : everything
--   editor            : projects, articles, media, FAQs (content only)
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- =====================================================================
-- 1. ADMIN HELPERS
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.admin_profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email VARCHAR(255) NOT NULL UNIQUE,
    full_name VARCHAR(200) NOT NULL,
    role VARCHAR(50) DEFAULT 'admin' CHECK (role IN ('superadmin', 'admin', 'editor')),
    avatar_initials VARCHAR(10) DEFAULT 'KT',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.admin_profiles ENABLE ROW LEVEL SECURITY;

-- Signed-in user has any CMS role.
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.admin_profiles WHERE id = auth.uid());
$$;

-- Signed-in user is an administrator (not just an editor).
CREATE OR REPLACE FUNCTION public.is_manager()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.admin_profiles
     WHERE id = auth.uid() AND role IN ('superadmin', 'admin')
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_manager() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_manager() TO authenticated, service_role;

-- Administrators can read their own profile (used by the CMS to show the role).
DROP POLICY IF EXISTS "Admins can view their own profile" ON public.admin_profiles;
CREATE POLICY "Admins can view their own profile"
ON public.admin_profiles FOR SELECT TO authenticated
USING (auth.uid() = id);

-- Generic updated_at maintenance.
CREATE OR REPLACE FUNCTION public.cms_touch_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

-- =====================================================================
-- 2. MEDIA LIBRARY (extends the existing public.media_files table)
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.media_files (
    id VARCHAR(150) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    url TEXT NOT NULL,
    alt_text VARCHAR(300),
    caption TEXT,
    size_bytes BIGINT,
    mime_type VARCHAR(100),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.media_files ADD COLUMN IF NOT EXISTS storage_bucket VARCHAR(100);
ALTER TABLE public.media_files ADD COLUMN IF NOT EXISTS storage_path TEXT;
ALTER TABLE public.media_files ADD COLUMN IF NOT EXISTS width INT;
ALTER TABLE public.media_files ADD COLUMN IF NOT EXISTS height INT;
ALTER TABLE public.media_files ADD COLUMN IF NOT EXISTS folder VARCHAR(50) DEFAULT 'general';
ALTER TABLE public.media_files ADD COLUMN IF NOT EXISTS uploaded_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.media_files ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_media_files_created ON public.media_files (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_media_files_url ON public.media_files (url);
ALTER TABLE public.media_files ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_media_files_touch ON public.media_files;
CREATE TRIGGER trg_media_files_touch BEFORE UPDATE ON public.media_files
FOR EACH ROW EXECUTE FUNCTION public.cms_touch_updated_at();

-- Public read already exists in older scripts; (re)create it under a known name.
DROP POLICY IF EXISTS "Public visitors can view media files" ON public.media_files;
CREATE POLICY "Public visitors can view media files"
ON public.media_files FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "CMS admins insert media files" ON public.media_files;
CREATE POLICY "CMS admins insert media files"
ON public.media_files FOR INSERT TO authenticated WITH CHECK ((SELECT public.is_admin()));
DROP POLICY IF EXISTS "CMS admins update media files" ON public.media_files;
CREATE POLICY "CMS admins update media files"
ON public.media_files FOR UPDATE TO authenticated
USING ((SELECT public.is_admin())) WITH CHECK ((SELECT public.is_admin()));
DROP POLICY IF EXISTS "CMS admins delete media files" ON public.media_files;
CREATE POLICY "CMS admins delete media files"
ON public.media_files FOR DELETE TO authenticated USING ((SELECT public.is_admin()));

-- Public storage bucket for CMS images. Supabase Storage itself enforces
-- the size limit and image-only MIME types on every upload (server-side).
-- SVG is intentionally not allowed (it can carry scripts).
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('cms-media', 'cms-media', true, 10485760,
        ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'])
ON CONFLICT (id) DO UPDATE
  SET public = true,
      file_size_limit = EXCLUDED.file_size_limit,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "CMS media public read" ON storage.objects;
CREATE POLICY "CMS media public read"
ON storage.objects FOR SELECT TO anon, authenticated
USING (bucket_id = 'cms-media');

DROP POLICY IF EXISTS "CMS media admin upload" ON storage.objects;
CREATE POLICY "CMS media admin upload"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'cms-media' AND (SELECT public.is_admin()));

DROP POLICY IF EXISTS "CMS media admin update" ON storage.objects;
CREATE POLICY "CMS media admin update"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'cms-media' AND (SELECT public.is_admin()))
WITH CHECK (bucket_id = 'cms-media' AND (SELECT public.is_admin()));

DROP POLICY IF EXISTS "CMS media admin delete" ON storage.objects;
CREATE POLICY "CMS media admin delete"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'cms-media' AND (SELECT public.is_admin()));

-- =====================================================================
-- 3. ARTICLES — columns the CMS relies on + scheduling + recycle bin
-- =====================================================================
-- Older setup scripts differ; add anything missing without touching data.
ALTER TABLE public.articles ADD COLUMN IF NOT EXISTS related_post_slugs JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.articles ADD COLUMN IF NOT EXISTS additional_images JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.articles ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE public.articles ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
ALTER TABLE public.articles ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.articles ADD COLUMN IF NOT EXISTS updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_articles_deleted ON public.articles (deleted_at);
CREATE INDEX IF NOT EXISTS idx_articles_scheduled ON public.articles (scheduled_for) WHERE status = 'scheduled';

-- Public visitors see: published articles, plus scheduled articles whose
-- publication time has passed. Nothing in the recycle bin.
DROP POLICY IF EXISTS "Public visitors can only view published articles" ON public.articles;
CREATE POLICY "Public visitors can only view published articles"
ON public.articles FOR SELECT TO anon, authenticated
USING (
  deleted_at IS NULL
  AND (status = 'published' OR (status = 'scheduled' AND scheduled_for IS NOT NULL AND scheduled_for <= NOW()))
);

-- =====================================================================
-- 4. PROJECT CATEGORIES
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.project_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(120) NOT NULL UNIQUE,
    slug VARCHAR(120) NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    description TEXT,
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.project_categories ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_project_categories_touch ON public.project_categories;
CREATE TRIGGER trg_project_categories_touch BEFORE UPDATE ON public.project_categories
FOR EACH ROW EXECUTE FUNCTION public.cms_touch_updated_at();

INSERT INTO public.project_categories (name, slug, sort_order) VALUES
  ('Websites', 'websites', 10),
  ('Mobile applications', 'mobile-applications', 20),
  ('Desktop applications', 'desktop-applications', 30),
  ('School systems', 'school-systems', 40),
  ('Business systems', 'business-systems', 50),
  ('Cybersecurity', 'cybersecurity', 60),
  ('Networking', 'networking', 70),
  ('CCTV installations', 'cctv-installations', 80)
ON CONFLICT (slug) DO NOTHING;

DROP POLICY IF EXISTS "Public can view project categories" ON public.project_categories;
CREATE POLICY "Public can view project categories"
ON public.project_categories FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "CMS admins manage project categories" ON public.project_categories;
CREATE POLICY "CMS admins manage project categories"
ON public.project_categories FOR ALL TO authenticated
USING ((SELECT public.is_admin())) WITH CHECK ((SELECT public.is_admin()));

-- =====================================================================
-- 5. PROJECTS
-- =====================================================================
-- visibility     : draft | published  — whether the public can see it
-- project_status : completed | in_progress | archived — the work itself
-- deleted_at     : set = in the recycle bin (restorable)
-- A project is PUBLIC only when published, not archived and not deleted.
CREATE TABLE IF NOT EXISTS public.projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(200) NOT NULL CHECK (length(btrim(title)) >= 3),
    slug VARCHAR(200) NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    short_description VARCHAR(320) NOT NULL DEFAULT '',
    full_description TEXT NOT NULL DEFAULT '',
    category_id UUID REFERENCES public.project_categories(id) ON DELETE SET NULL,
    client_name VARCHAR(200),
    show_client BOOLEAN NOT NULL DEFAULT FALSE,
    location VARCHAR(200),
    completion_date DATE,
    project_status VARCHAR(20) NOT NULL DEFAULT 'completed'
        CHECK (project_status IN ('completed', 'in_progress', 'archived')),
    visibility VARCHAR(20) NOT NULL DEFAULT 'draft'
        CHECK (visibility IN ('draft', 'published')),
    technologies TEXT[] NOT NULL DEFAULT '{}',
    services TEXT[] NOT NULL DEFAULT '{}',
    challenges TEXT,
    solution TEXT,
    outcomes TEXT,
    is_featured BOOLEAN NOT NULL DEFAULT FALSE,
    cover_media_id VARCHAR(150) REFERENCES public.media_files(id) ON DELETE SET NULL,
    cover_image_url TEXT,
    cover_image_alt VARCHAR(300),
    external_url TEXT CHECK (external_url IS NULL OR external_url ~* '^https?://'),
    seo_title VARCHAR(200),
    seo_description VARCHAR(320),
    published_at TIMESTAMPTZ,
    deleted_at TIMESTAMPTZ,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_projects_public
  ON public.projects (visibility, project_status, completion_date DESC)
  WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_projects_category ON public.projects (category_id);
CREATE INDEX IF NOT EXISTS idx_projects_updated ON public.projects (updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_projects_cover_media ON public.projects (cover_media_id);

ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;

-- Keep published_at/updated_by consistent no matter which client writes.
CREATE OR REPLACE FUNCTION public.projects_before_write()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := NOW();
  NEW.updated_by := COALESCE(auth.uid(), NEW.updated_by);
  IF TG_OP = 'INSERT' THEN
    NEW.created_by := COALESCE(NEW.created_by, auth.uid());
  END IF;
  IF NEW.visibility = 'published' AND NEW.published_at IS NULL THEN
    NEW.published_at := NOW();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_projects_before_write ON public.projects;
CREATE TRIGGER trg_projects_before_write BEFORE INSERT OR UPDATE ON public.projects
FOR EACH ROW EXECUTE FUNCTION public.projects_before_write();

DROP POLICY IF EXISTS "Public can view published projects" ON public.projects;
CREATE POLICY "Public can view published projects"
ON public.projects FOR SELECT TO anon, authenticated
USING (visibility = 'published' AND project_status <> 'archived' AND deleted_at IS NULL);

DROP POLICY IF EXISTS "CMS admins manage projects" ON public.projects;
CREATE POLICY "CMS admins manage projects"
ON public.projects FOR ALL TO authenticated
USING ((SELECT public.is_admin())) WITH CHECK ((SELECT public.is_admin()));

-- =====================================================================
-- 6. PROJECT GALLERY IMAGES
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.project_images (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    media_id VARCHAR(150) REFERENCES public.media_files(id) ON DELETE SET NULL,
    image_url TEXT NOT NULL,
    alt_text VARCHAR(300) NOT NULL DEFAULT '',
    caption TEXT,
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_project_images_project ON public.project_images (project_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_project_images_media ON public.project_images (media_id);
ALTER TABLE public.project_images ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view images of published projects" ON public.project_images;
CREATE POLICY "Public can view images of published projects"
ON public.project_images FOR SELECT TO anon, authenticated
USING (EXISTS (
  SELECT 1 FROM public.projects p
   WHERE p.id = project_images.project_id
     AND p.visibility = 'published' AND p.project_status <> 'archived' AND p.deleted_at IS NULL
));

DROP POLICY IF EXISTS "CMS admins manage project images" ON public.project_images;
CREATE POLICY "CMS admins manage project images"
ON public.project_images FOR ALL TO authenticated
USING ((SELECT public.is_admin())) WITH CHECK ((SELECT public.is_admin()));

-- Replace a project's gallery in one transaction (no half-saved galleries).
CREATE OR REPLACE FUNCTION public.replace_project_gallery(p_project_id UUID, p_images JSONB)
RETURNS VOID LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'not_authorised' USING ERRCODE = '42501';
  END IF;
  DELETE FROM public.project_images WHERE project_id = p_project_id;
  INSERT INTO public.project_images (project_id, media_id, image_url, alt_text, caption, sort_order)
  SELECT p_project_id,
         NULLIF(img->>'media_id', ''),
         img->>'image_url',
         left(COALESCE(img->>'alt_text', ''), 300),
         NULLIF(img->>'caption', ''),
         (ord - 1)::INT
    FROM jsonb_array_elements(COALESCE(p_images, '[]'::jsonb)) WITH ORDINALITY AS t(img, ord)
   WHERE COALESCE(img->>'image_url', '') <> '';
END;
$$;
REVOKE ALL ON FUNCTION public.replace_project_gallery(UUID, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.replace_project_gallery(UUID, JSONB) TO authenticated;

-- =====================================================================
-- 7. CONTACT ENQUIRIES
-- =====================================================================
-- Written only by the server (api/contact-enquiry.ts, service role).
-- Visitors have no direct access at all.
CREATE TABLE IF NOT EXISTS public.contact_enquiries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reference VARCHAR(40) NOT NULL UNIQUE,
    full_name VARCHAR(200) NOT NULL,
    email VARCHAR(254) NOT NULL,
    phone VARCHAR(60),
    service VARCHAR(200),
    subject VARCHAR(300) NOT NULL,
    message TEXT NOT NULL,
    source_path VARCHAR(300),
    consent BOOLEAN NOT NULL DEFAULT TRUE,
    status VARCHAR(20) NOT NULL DEFAULT 'new'
        CHECK (status IN ('new', 'contacted', 'in_progress', 'completed', 'archived')),
    admin_notes TEXT,
    email_notification_sent BOOLEAN NOT NULL DEFAULT FALSE,
    handled_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_enquiries_status ON public.contact_enquiries (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_enquiries_email ON public.contact_enquiries (email);
ALTER TABLE public.contact_enquiries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.contact_enquiries FROM anon;

DROP TRIGGER IF EXISTS trg_enquiries_touch ON public.contact_enquiries;
CREATE TRIGGER trg_enquiries_touch BEFORE UPDATE ON public.contact_enquiries
FOR EACH ROW EXECUTE FUNCTION public.cms_touch_updated_at();

DROP POLICY IF EXISTS "Managers can view enquiries" ON public.contact_enquiries;
CREATE POLICY "Managers can view enquiries"
ON public.contact_enquiries FOR SELECT TO authenticated USING ((SELECT public.is_manager()));
DROP POLICY IF EXISTS "Managers can update enquiries" ON public.contact_enquiries;
CREATE POLICY "Managers can update enquiries"
ON public.contact_enquiries FOR UPDATE TO authenticated
USING ((SELECT public.is_manager())) WITH CHECK ((SELECT public.is_manager()));
DROP POLICY IF EXISTS "Managers can delete enquiries" ON public.contact_enquiries;
CREATE POLICY "Managers can delete enquiries"
ON public.contact_enquiries FOR DELETE TO authenticated USING ((SELECT public.is_manager()));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.contact_enquiries TO service_role;
GRANT SELECT, UPDATE, DELETE ON public.contact_enquiries TO authenticated;

-- =====================================================================
-- 8. WEBSITE CONTENT (key/value sections) AND FAQs
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.site_settings (
    key VARCHAR(60) PRIMARY KEY CHECK (key ~ '^[a-z0-9_]+$'),
    value JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_site_settings_touch ON public.site_settings;
CREATE TRIGGER trg_site_settings_touch BEFORE UPDATE ON public.site_settings
FOR EACH ROW EXECUTE FUNCTION public.cms_touch_updated_at();

DROP POLICY IF EXISTS "Public can read website content" ON public.site_settings;
CREATE POLICY "Public can read website content"
ON public.site_settings FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Managers edit website content" ON public.site_settings;
CREATE POLICY "Managers edit website content"
ON public.site_settings FOR ALL TO authenticated
USING ((SELECT public.is_manager())) WITH CHECK ((SELECT public.is_manager()));

CREATE TABLE IF NOT EXISTS public.faqs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    question VARCHAR(400) NOT NULL,
    answer TEXT NOT NULL,
    category VARCHAR(100) NOT NULL DEFAULT 'General',
    sort_order INT NOT NULL DEFAULT 0,
    is_published BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_faqs_order ON public.faqs (category, sort_order);
ALTER TABLE public.faqs ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_faqs_touch ON public.faqs;
CREATE TRIGGER trg_faqs_touch BEFORE UPDATE ON public.faqs
FOR EACH ROW EXECUTE FUNCTION public.cms_touch_updated_at();

DROP POLICY IF EXISTS "Public can read published FAQs" ON public.faqs;
CREATE POLICY "Public can read published FAQs"
ON public.faqs FOR SELECT TO anon, authenticated USING (is_published);
DROP POLICY IF EXISTS "CMS admins manage FAQs" ON public.faqs;
CREATE POLICY "CMS admins manage FAQs"
ON public.faqs FOR ALL TO authenticated
USING ((SELECT public.is_admin())) WITH CHECK ((SELECT public.is_admin()));

-- =====================================================================
-- 9. NEWSLETTER CAMPAIGNS + PER-RECIPIENT DELIVERY RECORDS
-- =====================================================================
-- Sending is done ONLY by the server (api/newsletter-campaign.ts) which
-- records the email provider's real response for every recipient.
CREATE TABLE IF NOT EXISTS public.newsletter_campaigns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    subject VARCHAR(200) NOT NULL,
    preheader VARCHAR(200),
    body_html TEXT NOT NULL DEFAULT '',
    status VARCHAR(20) NOT NULL DEFAULT 'draft'
        CHECK (status IN ('draft', 'sending', 'sent', 'partially_sent', 'failed')),
    recipient_count INT NOT NULL DEFAULT 0,
    sent_count INT NOT NULL DEFAULT 0,
    failed_count INT NOT NULL DEFAULT 0,
    last_error TEXT,
    test_sent_to VARCHAR(254),
    test_sent_at TIMESTAMPTZ,
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.newsletter_campaigns ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_campaigns_touch ON public.newsletter_campaigns;
CREATE TRIGGER trg_campaigns_touch BEFORE UPDATE ON public.newsletter_campaigns
FOR EACH ROW EXECUTE FUNCTION public.cms_touch_updated_at();

DROP POLICY IF EXISTS "Managers view campaigns" ON public.newsletter_campaigns;
CREATE POLICY "Managers view campaigns"
ON public.newsletter_campaigns FOR SELECT TO authenticated USING ((SELECT public.is_manager()));
-- Managers may create/edit/delete DRAFTS only; status changes come from the server.
DROP POLICY IF EXISTS "Managers create draft campaigns" ON public.newsletter_campaigns;
CREATE POLICY "Managers create draft campaigns"
ON public.newsletter_campaigns FOR INSERT TO authenticated
WITH CHECK ((SELECT public.is_manager()) AND status = 'draft' AND sent_count = 0);
DROP POLICY IF EXISTS "Managers edit draft campaigns" ON public.newsletter_campaigns;
CREATE POLICY "Managers edit draft campaigns"
ON public.newsletter_campaigns FOR UPDATE TO authenticated
USING ((SELECT public.is_manager()) AND status = 'draft')
WITH CHECK ((SELECT public.is_manager()) AND status = 'draft' AND sent_count = 0);
DROP POLICY IF EXISTS "Managers delete draft campaigns" ON public.newsletter_campaigns;
CREATE POLICY "Managers delete draft campaigns"
ON public.newsletter_campaigns FOR DELETE TO authenticated
USING ((SELECT public.is_manager()) AND status = 'draft');

CREATE TABLE IF NOT EXISTS public.newsletter_deliveries (
    id BIGSERIAL PRIMARY KEY,
    campaign_id UUID NOT NULL REFERENCES public.newsletter_campaigns(id) ON DELETE CASCADE,
    subscriber_id UUID REFERENCES public.newsletter_subscribers(id) ON DELETE SET NULL,
    email VARCHAR(254) NOT NULL,
    status VARCHAR(20) NOT NULL CHECK (status IN ('sent', 'failed')),
    provider_message_id VARCHAR(200),
    error TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT newsletter_deliveries_once UNIQUE (campaign_id, email)
);
CREATE INDEX IF NOT EXISTS idx_deliveries_campaign ON public.newsletter_deliveries (campaign_id, status);
ALTER TABLE public.newsletter_deliveries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.newsletter_deliveries FROM anon;

DROP POLICY IF EXISTS "Managers view deliveries" ON public.newsletter_deliveries;
CREATE POLICY "Managers view deliveries"
ON public.newsletter_deliveries FOR SELECT TO authenticated USING ((SELECT public.is_manager()));

-- Short-lived lease so only one server invocation sends a campaign at a time
-- (sending is resumable across several invocations).
ALTER TABLE public.newsletter_campaigns ADD COLUMN IF NOT EXISTS send_lock UUID;
ALTER TABLE public.newsletter_campaigns ADD COLUMN IF NOT EXISTS send_lock_expires_at TIMESTAMPTZ;

-- Subscriber email addresses are personal data: restrict them to managers
-- (superadmin/admin). Editors only manage content. This narrows the policies
-- created by migration_newsletter.sql; it never widens access.
DROP POLICY IF EXISTS "Admins can view newsletter subscribers" ON public.newsletter_subscribers;
DROP POLICY IF EXISTS "Admins can update newsletter subscribers" ON public.newsletter_subscribers;
DROP POLICY IF EXISTS "Admins can delete newsletter subscribers" ON public.newsletter_subscribers;
DROP POLICY IF EXISTS "Managers view subscribers" ON public.newsletter_subscribers;
CREATE POLICY "Managers view subscribers"
ON public.newsletter_subscribers FOR SELECT TO authenticated USING ((SELECT public.is_manager()));
DROP POLICY IF EXISTS "Managers update subscribers" ON public.newsletter_subscribers;
CREATE POLICY "Managers update subscribers"
ON public.newsletter_subscribers FOR UPDATE TO authenticated
USING ((SELECT public.is_manager())) WITH CHECK ((SELECT public.is_manager()));
DROP POLICY IF EXISTS "Managers delete subscribers" ON public.newsletter_subscribers;
CREATE POLICY "Managers delete subscribers"
ON public.newsletter_subscribers FOR DELETE TO authenticated USING ((SELECT public.is_manager()));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.newsletter_campaigns TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.newsletter_deliveries TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.newsletter_deliveries_id_seq TO service_role;

-- =====================================================================
-- 10. ACTIVITY LOG (written by triggers — cannot be forged by clients)
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.activity_log (
    id BIGSERIAL PRIMARY KEY,
    actor_id UUID,
    actor_email VARCHAR(254),
    action VARCHAR(40) NOT NULL,
    entity_type VARCHAR(40) NOT NULL,
    entity_id TEXT,
    entity_label TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_activity_created ON public.activity_log (created_at DESC);
ALTER TABLE public.activity_log ENABLE ROW LEVEL SECURITY;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.activity_log FROM anon, authenticated;

DROP POLICY IF EXISTS "CMS admins view activity" ON public.activity_log;
CREATE POLICY "CMS admins view activity"
ON public.activity_log FOR SELECT TO authenticated
USING ((SELECT public.is_manager()) OR ((SELECT public.is_admin()) AND entity_type <> 'enquiry'));

CREATE OR REPLACE FUNCTION public.cms_log_activity()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_row    JSONB := to_jsonb(COALESCE(NEW, OLD));
  v_old    JSONB := CASE WHEN TG_OP = 'UPDATE' THEN to_jsonb(OLD) ELSE NULL END;
  v_action TEXT := lower(TG_OP);
  v_label  TEXT := COALESCE(v_row->>'title', v_row->>'subject', v_row->>'question',
                            v_row->>'name', v_row->>'reference', v_row->>'key');
  v_type   TEXT := TG_ARGV[0];
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_action := CASE WHEN v_type = 'enquiry' THEN 'received' ELSE 'created' END;
  ELSIF TG_OP = 'DELETE' THEN
    v_action := 'deleted';
  ELSE
    IF (v_old->>'deleted_at') IS NULL AND (v_row->>'deleted_at') IS NOT NULL THEN
      v_action := 'moved_to_trash';
    ELSIF (v_old->>'deleted_at') IS NOT NULL AND (v_row->>'deleted_at') IS NULL THEN
      v_action := 'restored';
    ELSIF v_type = 'project' AND v_old->>'visibility' IS DISTINCT FROM v_row->>'visibility' THEN
      v_action := CASE WHEN v_row->>'visibility' = 'published' THEN 'published' ELSE 'unpublished' END;
    ELSIF v_type = 'project' AND v_row->>'project_status' = 'archived'
          AND v_old->>'project_status' IS DISTINCT FROM 'archived' THEN
      v_action := 'archived';
    ELSIF v_type = 'article' AND v_old->>'status' IS DISTINCT FROM v_row->>'status' THEN
      v_action := CASE v_row->>'status' WHEN 'published' THEN 'published'
                                        WHEN 'scheduled' THEN 'scheduled'
                                        ELSE 'unpublished' END;
    ELSIF v_type = 'enquiry' AND v_old->>'status' IS DISTINCT FROM v_row->>'status' THEN
      v_action := 'status_' || (v_row->>'status');
    ELSE
      v_action := 'updated';
    END IF;
  END IF;

  INSERT INTO public.activity_log (actor_id, actor_email, action, entity_type, entity_id, entity_label)
  VALUES (auth.uid(), NULLIF(auth.jwt()->>'email', ''), v_action, v_type,
          COALESCE(v_row->>'id', v_row->>'key'), left(v_label, 300));
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  -- Logging must never block the real operation.
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.cms_log_activity() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_log_projects ON public.projects;
CREATE TRIGGER trg_log_projects AFTER INSERT OR UPDATE OR DELETE ON public.projects
FOR EACH ROW EXECUTE FUNCTION public.cms_log_activity('project');

DROP TRIGGER IF EXISTS trg_log_articles ON public.articles;
CREATE TRIGGER trg_log_articles AFTER INSERT OR UPDATE OR DELETE ON public.articles
FOR EACH ROW EXECUTE FUNCTION public.cms_log_activity('article');

DROP TRIGGER IF EXISTS trg_log_media ON public.media_files;
CREATE TRIGGER trg_log_media AFTER INSERT OR DELETE ON public.media_files
FOR EACH ROW EXECUTE FUNCTION public.cms_log_activity('media');

DROP TRIGGER IF EXISTS trg_log_enquiries ON public.contact_enquiries;
CREATE TRIGGER trg_log_enquiries AFTER INSERT OR UPDATE OF status OR DELETE ON public.contact_enquiries
FOR EACH ROW EXECUTE FUNCTION public.cms_log_activity('enquiry');

DROP TRIGGER IF EXISTS trg_log_site_settings ON public.site_settings;
CREATE TRIGGER trg_log_site_settings AFTER INSERT OR UPDATE ON public.site_settings
FOR EACH ROW EXECUTE FUNCTION public.cms_log_activity('website_content');

DROP TRIGGER IF EXISTS trg_log_faqs ON public.faqs;
CREATE TRIGGER trg_log_faqs AFTER INSERT OR UPDATE OR DELETE ON public.faqs
FOR EACH ROW EXECUTE FUNCTION public.cms_log_activity('faq');

-- =====================================================================
-- 11. MEDIA USAGE — find where an image is used; block unsafe deletion
-- =====================================================================
CREATE OR REPLACE FUNCTION public.media_usage(p_url TEXT, p_media_id TEXT DEFAULT NULL)
RETURNS TABLE (entity_type TEXT, entity_id TEXT, label TEXT, is_public BOOLEAN)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT 'project', p.id::TEXT, p.title,
         (p.visibility = 'published' AND p.project_status <> 'archived' AND p.deleted_at IS NULL)
    FROM public.projects p
   WHERE p.cover_image_url = p_url OR (p_media_id IS NOT NULL AND p.cover_media_id = p_media_id)
  UNION
  SELECT 'project_gallery', p.id::TEXT, p.title,
         (p.visibility = 'published' AND p.project_status <> 'archived' AND p.deleted_at IS NULL)
    FROM public.project_images i JOIN public.projects p ON p.id = i.project_id
   WHERE i.image_url = p_url OR (p_media_id IS NOT NULL AND i.media_id = p_media_id)
  UNION
  SELECT 'article', a.id::TEXT, a.title, (a.status = 'published' AND a.deleted_at IS NULL)
    FROM public.articles a
   WHERE a.cover_image = p_url
      OR position(p_url IN COALESCE(a.content, '')) > 0
      OR position(p_url IN COALESCE(a.additional_images::TEXT, '')) > 0
  UNION
  SELECT 'website_content', s.key, s.key, TRUE
    FROM public.site_settings s
   WHERE position(p_url IN s.value::TEXT) > 0;
$$;
REVOKE ALL ON FUNCTION public.media_usage(TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.media_usage(TEXT, TEXT) TO authenticated;

-- Hard guarantee: a library image that is still referenced cannot be deleted.
CREATE OR REPLACE FUNCTION public.media_files_prevent_delete_in_use()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_where TEXT;
BEGIN
  SELECT string_agg(DISTINCT entity_type || ': ' || label, '; ')
    INTO v_where
    FROM public.media_usage(OLD.url, OLD.id);
  IF v_where IS NOT NULL THEN
    RAISE EXCEPTION 'media_in_use: %', v_where USING ERRCODE = '23503';
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_media_files_prevent_delete ON public.media_files;
CREATE TRIGGER trg_media_files_prevent_delete BEFORE DELETE ON public.media_files
FOR EACH ROW EXECUTE FUNCTION public.media_files_prevent_delete_in_use();

-- =====================================================================
-- 12. SECURITY HARDENING OF EXISTING TABLES
-- Older scripts let ANY signed-in Supabase user edit articles, media,
-- quotations, bookings and images. This replaces "USING (true)" on those
-- write/manage policies with an administrator check. Public read and
-- visitor-submission policies are left exactly as they are.
-- Skipped (with a warning) until at least one administrator exists.
-- =====================================================================
DO $$
DECLARE
  r RECORD;
  v_tables TEXT[] := ARRAY['articles', 'categories', 'authors', 'article_images', 'media_files',
                           'media_library', 'quotation_requests', 'consultation_availability',
                           'blocked_dates', 'consultation_bookings'];
  v_new_qual TEXT;
  v_new_check TEXT;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.admin_profiles) THEN
    RAISE WARNING 'KJT CMS: no rows in public.admin_profiles yet — security hardening skipped. Add your administrator and run this script again.';
    RETURN;
  END IF;

  -- (a) Table policies granted to "authenticated" with an always-true condition.
  FOR r IN
    SELECT schemaname, tablename, policyname, cmd, qual, with_check
      FROM pg_policies
     WHERE schemaname = 'public'
       AND tablename = ANY (v_tables)
       AND roles = ARRAY['authenticated']::name[]
       AND cmd IN ('ALL', 'UPDATE', 'DELETE', 'INSERT', 'SELECT')
       AND (COALESCE(qual, 'true') = 'true' AND COALESCE(with_check, 'true') = 'true')
  LOOP
    IF r.cmd = 'INSERT' THEN
      EXECUTE format('ALTER POLICY %I ON %I.%I WITH CHECK ((SELECT public.is_admin()))',
                     r.policyname, r.schemaname, r.tablename);
    ELSIF r.cmd IN ('SELECT', 'DELETE') THEN
      EXECUTE format('ALTER POLICY %I ON %I.%I USING ((SELECT public.is_admin()))',
                     r.policyname, r.schemaname, r.tablename);
    ELSE
      EXECUTE format('ALTER POLICY %I ON %I.%I USING ((SELECT public.is_admin())) WITH CHECK ((SELECT public.is_admin()))',
                     r.policyname, r.schemaname, r.tablename);
    END IF;
    RAISE NOTICE 'KJT CMS: restricted policy "%" on %.% to administrators', r.policyname, r.schemaname, r.tablename;
  END LOOP;

  -- (b) Storage policies for the older buckets, granted to "authenticated".
  FOR r IN
    SELECT policyname, cmd, qual, with_check
      FROM pg_policies
     WHERE schemaname = 'storage' AND tablename = 'objects'
       AND roles = ARRAY['authenticated']::name[]
       AND (COALESCE(qual, '') || COALESCE(with_check, '')) ~ '(article-images|quotation-files)'
       AND (COALESCE(qual, '') || COALESCE(with_check, '')) !~ 'is_admin'
  LOOP
    v_new_qual := CASE WHEN r.qual IS NOT NULL THEN format('((%s) AND (SELECT public.is_admin()))', r.qual) END;
    v_new_check := CASE WHEN r.with_check IS NOT NULL THEN format('((%s) AND (SELECT public.is_admin()))', r.with_check) END;
    IF v_new_qual IS NOT NULL AND v_new_check IS NOT NULL THEN
      EXECUTE format('ALTER POLICY %I ON storage.objects USING %s WITH CHECK %s', r.policyname, v_new_qual, v_new_check);
    ELSIF v_new_qual IS NOT NULL THEN
      EXECUTE format('ALTER POLICY %I ON storage.objects USING %s', r.policyname, v_new_qual);
    ELSIF v_new_check IS NOT NULL THEN
      EXECUTE format('ALTER POLICY %I ON storage.objects WITH CHECK %s', r.policyname, v_new_check);
    END IF;
    RAISE NOTICE 'KJT CMS: restricted storage policy "%" to administrators', r.policyname;
  END LOOP;
END;
$$;

-- =====================================================================
-- 13. TABLE PRIVILEGES FOR THE API ROLES
-- (RLS above decides which rows each role may actually touch.)
-- =====================================================================
GRANT SELECT ON public.project_categories, public.projects, public.project_images,
                public.site_settings, public.faqs, public.media_files TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.project_categories, public.projects,
                public.project_images, public.site_settings, public.faqs, public.media_files,
                public.newsletter_campaigns TO authenticated;
GRANT SELECT ON public.newsletter_deliveries, public.activity_log TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.projects, public.project_images,
                public.project_categories, public.site_settings, public.faqs,
                public.media_files, public.activity_log TO service_role;

-- =====================================================================
-- END — CMS v2
-- =====================================================================
