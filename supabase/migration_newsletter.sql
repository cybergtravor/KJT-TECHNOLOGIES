-- =====================================================================
-- KJT TECHNOLOGIES — NEWSLETTER SUBSCRIBERS + ADMIN ACCESS HELPER
-- =====================================================================
-- Safe to run more than once (idempotent). Does NOT modify or delete any
-- existing rows in other tables.
--
-- HOW TO RUN
--   Supabase Dashboard → SQL Editor → New query → paste this file → Run.
--
-- WHAT IT CREATES
--   1. public.is_admin()                 — true when the signed-in user has a
--                                          row in public.admin_profiles.
--   2. public.newsletter_subscribers     — subscriber list (RLS protected).
--   3. public.newsletter_subscribe()     — atomic subscribe / resubscribe.
--   4. public.newsletter_unsubscribe()   — token-based unsubscribe.
--
-- SECURITY MODEL
--   * Visitors (anon role) have NO direct access to the subscriber table.
--   * The website's Vercel function (api/newsletter-subscribe.ts) calls the
--     two RPC functions with the SUPABASE_SERVICE_ROLE_KEY, which never
--     leaves the server.
--   * Signed-in administrators listed in public.admin_profiles can view,
--     update and delete subscribers from the admin dashboard.
--
-- IMPORTANT: make sure your administrator account has a row in
-- public.admin_profiles, otherwise the admin Newsletter page will show an
-- empty list. Example (replace the email):
--
--   INSERT INTO public.admin_profiles (id, email, full_name, role)
--   SELECT id, email, 'KJT Administrator', 'superadmin'
--   FROM auth.users WHERE email = 'you@example.com'
--   ON CONFLICT (id) DO NOTHING;
-- =====================================================================

-- ---------------------------------------------------------------------
-- 0. admin_profiles (normally created by setup.sql — repeated here so this
--    migration also works on its own)
-- ---------------------------------------------------------------------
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

-- ---------------------------------------------------------------------
-- 1. is_admin() helper
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.admin_profiles WHERE id = auth.uid());
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

-- ---------------------------------------------------------------------
-- 2. Subscriber table
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.newsletter_subscribers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(254) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'unsubscribed')),
    source VARCHAR(100) NOT NULL DEFAULT 'website',
    unsubscribe_token UUID NOT NULL DEFAULT gen_random_uuid(),
    subscribed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    unsubscribed_at TIMESTAMPTZ,
    welcome_email_sent_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT newsletter_email_normalised CHECK (email = lower(btrim(email))),
    CONSTRAINT newsletter_email_format
        CHECK (email ~ '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$')
);

CREATE UNIQUE INDEX IF NOT EXISTS newsletter_subscribers_email_key
    ON public.newsletter_subscribers (email);
CREATE UNIQUE INDEX IF NOT EXISTS newsletter_subscribers_token_key
    ON public.newsletter_subscribers (unsubscribe_token);
CREATE INDEX IF NOT EXISTS newsletter_subscribers_status_idx
    ON public.newsletter_subscribers (status, subscribed_at DESC);

ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;

-- Visitors get nothing. Only administrators can read/manage the list.
REVOKE ALL ON TABLE public.newsletter_subscribers FROM anon;

DROP POLICY IF EXISTS "Admins can view newsletter subscribers" ON public.newsletter_subscribers;
CREATE POLICY "Admins can view newsletter subscribers"
ON public.newsletter_subscribers FOR SELECT
TO authenticated
USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can update newsletter subscribers" ON public.newsletter_subscribers;
CREATE POLICY "Admins can update newsletter subscribers"
ON public.newsletter_subscribers FOR UPDATE
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete newsletter subscribers" ON public.newsletter_subscribers;
CREATE POLICY "Admins can delete newsletter subscribers"
ON public.newsletter_subscribers FOR DELETE
TO authenticated
USING (public.is_admin());

-- ---------------------------------------------------------------------
-- 3. Atomic subscribe / resubscribe
--    Returns one row: (out_id, out_outcome, out_token)
--    out_outcome: 'subscribed' | 'resubscribed' | 'already_subscribed'
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.newsletter_subscribe(p_email TEXT, p_source TEXT DEFAULT 'website')
RETURNS TABLE (out_id UUID, out_outcome TEXT, out_token UUID)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_email  TEXT := lower(btrim(coalesce(p_email, '')));
    v_source TEXT := left(coalesce(nullif(btrim(p_source), ''), 'website'), 100);
    v_row    public.newsletter_subscribers%ROWTYPE;
BEGIN
    IF length(v_email) > 254 OR v_email !~ '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$' THEN
        RAISE EXCEPTION 'invalid_email' USING ERRCODE = '22023';
    END IF;

    SELECT * INTO v_row FROM public.newsletter_subscribers WHERE email = v_email FOR UPDATE;

    IF NOT FOUND THEN
        BEGIN
            INSERT INTO public.newsletter_subscribers (email, source)
            VALUES (v_email, v_source)
            RETURNING * INTO v_row;
            RETURN QUERY SELECT v_row.id, 'subscribed'::TEXT, v_row.unsubscribe_token;
            RETURN;
        EXCEPTION WHEN unique_violation THEN
            -- A parallel request inserted the same address first.
            SELECT * INTO v_row FROM public.newsletter_subscribers WHERE email = v_email;
            RETURN QUERY SELECT v_row.id, 'already_subscribed'::TEXT, v_row.unsubscribe_token;
            RETURN;
        END;
    END IF;

    IF v_row.status = 'active' THEN
        RETURN QUERY SELECT v_row.id, 'already_subscribed'::TEXT, v_row.unsubscribe_token;
        RETURN;
    END IF;

    UPDATE public.newsletter_subscribers
       SET status = 'active',
           source = v_source,
           subscribed_at = NOW(),
           unsubscribed_at = NULL,
           welcome_email_sent_at = NULL,
           unsubscribe_token = gen_random_uuid(),
           updated_at = NOW()
     WHERE id = v_row.id
    RETURNING * INTO v_row;

    RETURN QUERY SELECT v_row.id, 'resubscribed'::TEXT, v_row.unsubscribe_token;
END;
$$;

-- ---------------------------------------------------------------------
-- 4. Token-based unsubscribe
--    Returns: 'unsubscribed' | 'already_unsubscribed' | 'not_found'
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.newsletter_unsubscribe(p_token UUID)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_status TEXT;
BEGIN
    SELECT status INTO v_status FROM public.newsletter_subscribers
     WHERE unsubscribe_token = p_token FOR UPDATE;

    IF NOT FOUND THEN
        RETURN 'not_found';
    END IF;

    IF v_status = 'unsubscribed' THEN
        RETURN 'already_unsubscribed';
    END IF;

    UPDATE public.newsletter_subscribers
       SET status = 'unsubscribed', unsubscribed_at = NOW(), updated_at = NOW()
     WHERE unsubscribe_token = p_token;

    RETURN 'unsubscribed';
END;
$$;

-- Only the server (service_role) may call the RPC functions.
REVOKE ALL ON FUNCTION public.newsletter_subscribe(TEXT, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.newsletter_unsubscribe(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.newsletter_subscribe(TEXT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.newsletter_unsubscribe(UUID) TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.newsletter_subscribers TO service_role;
GRANT SELECT, UPDATE, DELETE ON public.newsletter_subscribers TO authenticated;
