-- =====================================================================
-- KJT TECHNOLOGIES — FOUNDER PORTFOLIO (migration_founder_v1.sql)
-- =====================================================================
-- ADDITIVE ONLY. Creates public.founder_profile (one row: a draft and a
-- published copy of the founder page) and adds projects.repository_url.
-- No existing table, row or policy is changed or removed.
--
-- Security model
--   * Visitors (anon) and signed-in users may read ONLY the published
--     columns, and only while the profile is published (column grants + RLS).
--   * The draft is never readable through the REST API; managers
--     (superadmin/admin, public.is_manager()) read and write it through the
--     SECURITY DEFINER functions below, each of which checks the caller's role.
--   * There are no INSERT/UPDATE/DELETE grants or policies on the table,
--     so the only way to change it is through those functions.
-- Safe to re-run: every statement is idempotent; the seed never overwrites
-- an existing row.
-- =====================================================================

BEGIN;

-- 1. Founder profile -----------------------------------------------------
CREATE TABLE IF NOT EXISTS public.founder_profile (
  id               SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  draft            JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(draft) = 'object'),
  published        JSONB CHECK (published IS NULL OR jsonb_typeof(published) = 'object'),
  is_published     BOOLEAN NOT NULL DEFAULT FALSE,
  published_at     TIMESTAMPTZ,
  draft_updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by       UUID
);

COMMENT ON TABLE public.founder_profile IS
  'Founder portfolio page (/founder). Single row. draft = CMS working copy (managers only, via functions); published = what visitors see.';

ALTER TABLE public.founder_profile ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.founder_profile FROM anon, authenticated;
GRANT SELECT (id, published, is_published, published_at, updated_at) ON public.founder_profile TO anon, authenticated;

DROP POLICY IF EXISTS "Public reads the published founder profile" ON public.founder_profile;
CREATE POLICY "Public reads the published founder profile"
  ON public.founder_profile FOR SELECT TO anon, authenticated
  USING (is_published);

-- 2. Manager functions ---------------------------------------------------
CREATE OR REPLACE FUNCTION public.founder_profile_admin()
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE r public.founder_profile;
BEGIN
  IF NOT public.is_manager() THEN
    RAISE EXCEPTION 'Only administrators can edit the founder profile.' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO r FROM public.founder_profile WHERE id = 1;
  IF NOT FOUND THEN RETURN NULL; END IF;
  RETURN jsonb_build_object(
    'draft', r.draft, 'published', r.published, 'is_published', r.is_published,
    'published_at', r.published_at, 'draft_updated_at', r.draft_updated_at,
    'updated_at', r.updated_at,
    'has_unpublished_changes', r.published IS DISTINCT FROM r.draft);
END;
$$;

-- Saves the draft. p_expected = the draft_updated_at the editor loaded; if
-- someone else saved in the meantime the save is refused (no silent overwrite).
CREATE OR REPLACE FUNCTION public.save_founder_draft(p_draft JSONB, p_expected TIMESTAMPTZ DEFAULT NULL)
RETURNS TIMESTAMPTZ
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_now TIMESTAMPTZ := clock_timestamp(); v_cur TIMESTAMPTZ;
BEGIN
  IF NOT public.is_manager() THEN
    RAISE EXCEPTION 'Only administrators can edit the founder profile.' USING ERRCODE = '42501';
  END IF;
  IF p_draft IS NULL OR jsonb_typeof(p_draft) <> 'object' THEN
    RAISE EXCEPTION 'The founder profile must be a JSON object.' USING ERRCODE = '22023';
  END IF;
  IF octet_length(p_draft::text) > 400000 THEN
    RAISE EXCEPTION 'The founder profile is too large to save.' USING ERRCODE = '22023';
  END IF;
  IF length(coalesce(p_draft->>'fullName', '')) < 2 THEN
    RAISE EXCEPTION 'Please enter the founder''s full name.' USING ERRCODE = '22023';
  END IF;

  SELECT draft_updated_at INTO v_cur FROM public.founder_profile WHERE id = 1 FOR UPDATE;
  IF NOT FOUND THEN
    INSERT INTO public.founder_profile (id, draft, draft_updated_at, updated_at, updated_by)
    VALUES (1, p_draft, v_now, v_now, auth.uid());
  ELSE
    IF p_expected IS NOT NULL AND v_cur IS DISTINCT FROM p_expected THEN
      RAISE EXCEPTION 'Someone else saved the founder profile after you opened it. Reload to see their changes.' USING ERRCODE = 'PT409';
    END IF;
    UPDATE public.founder_profile
       SET draft = p_draft, draft_updated_at = v_now, updated_at = v_now, updated_by = auth.uid()
     WHERE id = 1;
  END IF;

  INSERT INTO public.activity_log (actor_id, actor_email, action, entity_type, entity_id, entity_label)
  VALUES (auth.uid(), NULLIF(auth.jwt()->>'email', ''), 'updated', 'founder_profile', '1', 'Founder profile (draft)');
  RETURN v_now;
END;
$$;

CREATE OR REPLACE FUNCTION public.publish_founder_profile()
RETURNS TIMESTAMPTZ
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_now TIMESTAMPTZ := clock_timestamp();
BEGIN
  IF NOT public.is_manager() THEN
    RAISE EXCEPTION 'Only administrators can publish the founder profile.' USING ERRCODE = '42501';
  END IF;
  UPDATE public.founder_profile
     SET published = draft, is_published = TRUE, published_at = v_now, updated_at = v_now, updated_by = auth.uid()
   WHERE id = 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Save the founder profile before publishing it.' USING ERRCODE = 'P0002';
  END IF;
  INSERT INTO public.activity_log (actor_id, actor_email, action, entity_type, entity_id, entity_label)
  VALUES (auth.uid(), NULLIF(auth.jwt()->>'email', ''), 'published', 'founder_profile', '1', 'Founder profile');
  RETURN v_now;
END;
$$;

CREATE OR REPLACE FUNCTION public.unpublish_founder_profile()
RETURNS VOID
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_manager() THEN
    RAISE EXCEPTION 'Only administrators can unpublish the founder profile.' USING ERRCODE = '42501';
  END IF;
  UPDATE public.founder_profile SET is_published = FALSE, updated_at = clock_timestamp(), updated_by = auth.uid() WHERE id = 1;
  INSERT INTO public.activity_log (actor_id, actor_email, action, entity_type, entity_id, entity_label)
  VALUES (auth.uid(), NULLIF(auth.jwt()->>'email', ''), 'unpublished', 'founder_profile', '1', 'Founder profile');
END;
$$;

REVOKE ALL ON FUNCTION public.founder_profile_admin() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.save_founder_draft(JSONB, TIMESTAMPTZ) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.publish_founder_profile() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.unpublish_founder_profile() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.founder_profile_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.save_founder_draft(JSONB, TIMESTAMPTZ) TO authenticated;
GRANT EXECUTE ON FUNCTION public.publish_founder_profile() TO authenticated;
GRANT EXECUTE ON FUNCTION public.unpublish_founder_profile() TO authenticated;

-- 3. Projects: source-code repository link ------------------------------
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS repository_url TEXT;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'projects_repository_url_https') THEN
    ALTER TABLE public.projects ADD CONSTRAINT projects_repository_url_https
      CHECK (repository_url IS NULL OR (repository_url ~ '^https://[^[:space:]]+$' AND length(repository_url) <= 500));
  END IF;
END $$;
COMMENT ON COLUMN public.projects.repository_url IS 'Optional public source-code link (e.g. GitHub). https only.';

-- 4. Seed: the biography and sections supplied by KJT TECHNOLOGIES -------
-- Published as supplied. Never overwrites an existing profile.
INSERT INTO public.founder_profile (id, draft, published, is_published, published_at)
VALUES (1, $seed${"fullName":"Katumba Jonah Travor","title":"Founder, KJT TECHNOLOGIES","roles":["Founder, KJT TECHNOLOGIES","ICT & Business Teacher","Self-taught Software Developer","Cybersecurity & Digital Forensics Student"],"headline":"Building Technology. Exploring Possibilities. Creating Digital Solutions.","heroDescription":"Technology enthusiast, educator and self-taught software developer passionate about building innovative digital solutions through software engineering, AI-assisted development and continuous learning.","portrait":null,"aboutHeading":"About Katumba Jonah Travor","sections":[{"id":"introduction","heading":"Introduction","visible":true,"html":"<p>Katumba Jonah Travor is a technology enthusiast, educator and aspiring cybersecurity professional with a strong passion for software development, digital innovation and the transformative power of technology.</p><p>He is the founder of KJT TECHNOLOGIES, a technology company established in 2025 with a vision of delivering innovative software solutions, developing practical digital products and helping organisations embrace technology to solve real-world challenges.</p>"},{"id":"software-development-journey","heading":"Software development journey","visible":true,"html":"<p>A self-taught software developer, Katumba has developed his technical abilities through independent learning, hands-on experimentation, continuous research and building practical software applications. He is particularly interested in the evolving relationship between artificial intelligence and software engineering, exploring how AI-assisted development tools can accelerate the design, development and implementation of useful digital solutions.</p>"},{"id":"technology-journey","heading":"Technology journey","visible":true,"html":"<p>His work involves exploring software architecture, web application development, progressive web applications, business management systems, database technologies, automation and emerging technology.</p>"},{"id":"teaching-and-education","heading":"Teaching and education","visible":true,"html":"<p>Beyond software development, Katumba has a background in ICT and Business education. His teaching experience has strengthened his interest in technology literacy, problem-solving, digital skills development and making complex technological concepts easier to understand.</p>"},{"id":"cybersecurity-studies","heading":"Cybersecurity studies","visible":true,"html":"<p>He is also pursuing university studies in Cybersecurity and Digital Forensics, further developing his understanding of information security, digital investigations, cyber threats and the importance of protecting information systems in an increasingly connected world.</p>"},{"id":"entrepreneurship","heading":"Entrepreneurship","visible":true,"html":"<p>Through KJT TECHNOLOGIES, he aims to turn technological ideas into practical solutions, develop meaningful digital products and contribute to the advancement of technology in Uganda and beyond.</p>"},{"id":"philosophy","heading":"Philosophy","visible":true,"html":"<p>His philosophy is built around continuous learning, practical innovation and the belief that technology should not simply be impressive; it should solve problems, create opportunities and make people's lives and work better.</p>"}],"motto":"Learn continuously. Build boldly. Innovate responsibly.","timeline":[{"id":"kjt-established","title":"Establishment of KJT TECHNOLOGIES","date":"2025","description":"Founded KJT TECHNOLOGIES with a vision of delivering innovative software solutions, developing practical digital products and helping organisations embrace technology to solve real-world challenges.","visible":true},{"id":"self-directed-learning","title":"Continuous self-directed learning","date":"","description":"Developing technical abilities through independent learning, hands-on experimentation, continuous research and building practical software applications.","visible":true},{"id":"ict-business-education","title":"ICT and Business Education","date":"","description":"A background in ICT and Business education that strengthened his interest in technology literacy, problem-solving, digital skills development and making complex technological concepts easier to understand.","visible":true},{"id":"cybersecurity-studies","title":"Cybersecurity and Digital Forensics Studies","date":"","description":"University studies in Cybersecurity and Digital Forensics: information security, digital investigations, cyber threats and protecting information systems.","visible":true}],"portfolioIntro":"Software products and systems developed through KJT TECHNOLOGIES. Each links to its full page, with screenshots, technologies and status taken from the portfolio.","portfolio":[{"id":"skulora","kind":"product","ref":"skulora","role":"","capabilities":["School administration","Academic management","Financial management","Parent and student engagement","Digital learning resources","Institutional reporting"],"statusLabel":"","demoUrl":"","relatedArticleSlugs":[],"featured":true,"visible":true},{"id":"kagms","kind":"project","ref":"kikugi-auto-garage-management-system-kagms","role":"","capabilities":[],"statusLabel":"","demoUrl":"","relatedArticleSlugs":[],"featured":false,"visible":true},{"id":"bursarpro","kind":"project","ref":"bursarpro-ug-school-fees-management-and-bursary-system","role":"","capabilities":[],"statusLabel":"","demoUrl":"","relatedArticleSlugs":[],"featured":false,"visible":true}],"interestsIntro":"Areas Katumba works in and continues to study. These are interests and areas of practice, not claims of certified expertise.","interests":[{"id":"software-engineering","category":"Software engineering","items":[{"id":"software-development","label":"Software development","icon":"code"},{"id":"web-apps","label":"Web application development","icon":"globe"},{"id":"ai-assisted","label":"AI-assisted software development","icon":"sparkles"},{"id":"pwa","label":"Progressive Web Applications","icon":"smartphone"}]},{"id":"data-business","category":"Data and business systems","items":[{"id":"databases","label":"Database management","icon":"database"},{"id":"business-tech","label":"Business technology solutions","icon":"briefcase"},{"id":"automation","label":"Automation","icon":"workflow"},{"id":"digital-transformation","label":"Digital transformation","icon":"trending"}]},{"id":"security","category":"Security","items":[{"id":"cybersecurity","label":"Cybersecurity","icon":"shield"},{"id":"digital-forensics","label":"Digital forensics","icon":"fingerprint"}]},{"id":"education","category":"Education","items":[{"id":"tech-education","label":"Technology education","icon":"graduation"}]}],"teaching":{"intro":"As an ICT and Business teacher, Katumba brings a classroom perspective to technology: ideas are only useful when people can understand them and put them to work. His interests in education include:","focus":["Technology education","Digital literacy","Computer studies","Practical software skills","Business education","Encouraging innovation and problem-solving among learners"],"activities":[]},"insights":{"intro":"Articles and thoughts from Katumba on software development, AI, cybersecurity, technology entrepreneurship and lessons learned while building products.","articleSlugs":[]},"contact":{"heading":"Have an Idea? Let's Talk Technology.","text":"Whether it is a software idea, a school or business system, a digital product or a conversation about technology, you can reach Katumba directly.","whatsappNumber":"256708947448","whatsappMessage":"Hello Katumba, I visited your portfolio on the KJT TECHNOLOGIES website and would like to discuss a technology-related opportunity or project with you.","email":"travortechguy@gmail.com","showForm":true},"seo":{"title":"Katumba Jonah Travor — Founder of KJT TECHNOLOGIES","description":"Katumba Jonah Travor, founder of KJT TECHNOLOGIES: a self-taught software developer, ICT and Business teacher and Cybersecurity and Digital Forensics student.","imageUrl":"","imageAlt":"","canonicalPath":"/founder","noindex":false},"visibility":{"about":true,"timeline":true,"portfolio":true,"interests":true,"teaching":true,"insights":true,"contact":true}}$seed$::jsonb, $seed${"fullName":"Katumba Jonah Travor","title":"Founder, KJT TECHNOLOGIES","roles":["Founder, KJT TECHNOLOGIES","ICT & Business Teacher","Self-taught Software Developer","Cybersecurity & Digital Forensics Student"],"headline":"Building Technology. Exploring Possibilities. Creating Digital Solutions.","heroDescription":"Technology enthusiast, educator and self-taught software developer passionate about building innovative digital solutions through software engineering, AI-assisted development and continuous learning.","portrait":null,"aboutHeading":"About Katumba Jonah Travor","sections":[{"id":"introduction","heading":"Introduction","visible":true,"html":"<p>Katumba Jonah Travor is a technology enthusiast, educator and aspiring cybersecurity professional with a strong passion for software development, digital innovation and the transformative power of technology.</p><p>He is the founder of KJT TECHNOLOGIES, a technology company established in 2025 with a vision of delivering innovative software solutions, developing practical digital products and helping organisations embrace technology to solve real-world challenges.</p>"},{"id":"software-development-journey","heading":"Software development journey","visible":true,"html":"<p>A self-taught software developer, Katumba has developed his technical abilities through independent learning, hands-on experimentation, continuous research and building practical software applications. He is particularly interested in the evolving relationship between artificial intelligence and software engineering, exploring how AI-assisted development tools can accelerate the design, development and implementation of useful digital solutions.</p>"},{"id":"technology-journey","heading":"Technology journey","visible":true,"html":"<p>His work involves exploring software architecture, web application development, progressive web applications, business management systems, database technologies, automation and emerging technology.</p>"},{"id":"teaching-and-education","heading":"Teaching and education","visible":true,"html":"<p>Beyond software development, Katumba has a background in ICT and Business education. His teaching experience has strengthened his interest in technology literacy, problem-solving, digital skills development and making complex technological concepts easier to understand.</p>"},{"id":"cybersecurity-studies","heading":"Cybersecurity studies","visible":true,"html":"<p>He is also pursuing university studies in Cybersecurity and Digital Forensics, further developing his understanding of information security, digital investigations, cyber threats and the importance of protecting information systems in an increasingly connected world.</p>"},{"id":"entrepreneurship","heading":"Entrepreneurship","visible":true,"html":"<p>Through KJT TECHNOLOGIES, he aims to turn technological ideas into practical solutions, develop meaningful digital products and contribute to the advancement of technology in Uganda and beyond.</p>"},{"id":"philosophy","heading":"Philosophy","visible":true,"html":"<p>His philosophy is built around continuous learning, practical innovation and the belief that technology should not simply be impressive; it should solve problems, create opportunities and make people's lives and work better.</p>"}],"motto":"Learn continuously. Build boldly. Innovate responsibly.","timeline":[{"id":"kjt-established","title":"Establishment of KJT TECHNOLOGIES","date":"2025","description":"Founded KJT TECHNOLOGIES with a vision of delivering innovative software solutions, developing practical digital products and helping organisations embrace technology to solve real-world challenges.","visible":true},{"id":"self-directed-learning","title":"Continuous self-directed learning","date":"","description":"Developing technical abilities through independent learning, hands-on experimentation, continuous research and building practical software applications.","visible":true},{"id":"ict-business-education","title":"ICT and Business Education","date":"","description":"A background in ICT and Business education that strengthened his interest in technology literacy, problem-solving, digital skills development and making complex technological concepts easier to understand.","visible":true},{"id":"cybersecurity-studies","title":"Cybersecurity and Digital Forensics Studies","date":"","description":"University studies in Cybersecurity and Digital Forensics: information security, digital investigations, cyber threats and protecting information systems.","visible":true}],"portfolioIntro":"Software products and systems developed through KJT TECHNOLOGIES. Each links to its full page, with screenshots, technologies and status taken from the portfolio.","portfolio":[{"id":"skulora","kind":"product","ref":"skulora","role":"","capabilities":["School administration","Academic management","Financial management","Parent and student engagement","Digital learning resources","Institutional reporting"],"statusLabel":"","demoUrl":"","relatedArticleSlugs":[],"featured":true,"visible":true},{"id":"kagms","kind":"project","ref":"kikugi-auto-garage-management-system-kagms","role":"","capabilities":[],"statusLabel":"","demoUrl":"","relatedArticleSlugs":[],"featured":false,"visible":true},{"id":"bursarpro","kind":"project","ref":"bursarpro-ug-school-fees-management-and-bursary-system","role":"","capabilities":[],"statusLabel":"","demoUrl":"","relatedArticleSlugs":[],"featured":false,"visible":true}],"interestsIntro":"Areas Katumba works in and continues to study. These are interests and areas of practice, not claims of certified expertise.","interests":[{"id":"software-engineering","category":"Software engineering","items":[{"id":"software-development","label":"Software development","icon":"code"},{"id":"web-apps","label":"Web application development","icon":"globe"},{"id":"ai-assisted","label":"AI-assisted software development","icon":"sparkles"},{"id":"pwa","label":"Progressive Web Applications","icon":"smartphone"}]},{"id":"data-business","category":"Data and business systems","items":[{"id":"databases","label":"Database management","icon":"database"},{"id":"business-tech","label":"Business technology solutions","icon":"briefcase"},{"id":"automation","label":"Automation","icon":"workflow"},{"id":"digital-transformation","label":"Digital transformation","icon":"trending"}]},{"id":"security","category":"Security","items":[{"id":"cybersecurity","label":"Cybersecurity","icon":"shield"},{"id":"digital-forensics","label":"Digital forensics","icon":"fingerprint"}]},{"id":"education","category":"Education","items":[{"id":"tech-education","label":"Technology education","icon":"graduation"}]}],"teaching":{"intro":"As an ICT and Business teacher, Katumba brings a classroom perspective to technology: ideas are only useful when people can understand them and put them to work. His interests in education include:","focus":["Technology education","Digital literacy","Computer studies","Practical software skills","Business education","Encouraging innovation and problem-solving among learners"],"activities":[]},"insights":{"intro":"Articles and thoughts from Katumba on software development, AI, cybersecurity, technology entrepreneurship and lessons learned while building products.","articleSlugs":[]},"contact":{"heading":"Have an Idea? Let's Talk Technology.","text":"Whether it is a software idea, a school or business system, a digital product or a conversation about technology, you can reach Katumba directly.","whatsappNumber":"256708947448","whatsappMessage":"Hello Katumba, I visited your portfolio on the KJT TECHNOLOGIES website and would like to discuss a technology-related opportunity or project with you.","email":"travortechguy@gmail.com","showForm":true},"seo":{"title":"Katumba Jonah Travor — Founder of KJT TECHNOLOGIES","description":"Katumba Jonah Travor, founder of KJT TECHNOLOGIES: a self-taught software developer, ICT and Business teacher and Cybersecurity and Digital Forensics student.","imageUrl":"","imageAlt":"","canonicalPath":"/founder","noindex":false},"visibility":{"about":true,"timeline":true,"portfolio":true,"interests":true,"teaching":true,"insights":true,"contact":true}}$seed$::jsonb, TRUE, now())
ON CONFLICT (id) DO NOTHING;

COMMIT;
