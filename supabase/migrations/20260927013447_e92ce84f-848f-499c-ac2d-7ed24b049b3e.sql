CREATE TABLE public.companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  address text,
  info text,
  logo_url text,
  cover_url text,
  theme_color text,
  is_active boolean NOT NULL DEFAULT true,
  plan text NOT NULL DEFAULT 'Basic',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.companies TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.companies TO authenticated;
GRANT ALL ON public.companies TO service_role;
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.company_members (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.company_members TO authenticated;
GRANT ALL ON public.company_members TO service_role;
ALTER TABLE public.company_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own membership" ON public.company_members FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE TABLE public.platform_admins (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE
);
GRANT SELECT ON public.platform_admins TO authenticated;
GRANT ALL ON public.platform_admins TO service_role;
ALTER TABLE public.platform_admins ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own super" ON public.platform_admins FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.is_super_admin() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM public.platform_admins WHERE user_id = auth.uid()) $$;

CREATE OR REPLACE FUNCTION public.current_company_id() RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT m.company_id FROM public.company_members m JOIN public.companies c ON c.id = m.company_id
      WHERE m.user_id = auth.uid() AND c.is_active LIMIT 1 $$;

CREATE POLICY "public read active companies" ON public.companies FOR SELECT TO anon USING (is_active);
CREATE POLICY "members read own company" ON public.companies FOR SELECT TO authenticated USING (id = public.current_company_id() OR public.is_super_admin());
CREATE POLICY "admin update own company" ON public.companies FOR UPDATE TO authenticated
  USING ((id = public.current_company_id() AND public.has_role(auth.uid(), 'admin')) OR public.is_super_admin())
  WITH CHECK ((id = public.current_company_id() AND public.has_role(auth.uid(), 'admin')) OR public.is_super_admin());
CREATE POLICY "super insert company" ON public.companies FOR INSERT TO authenticated WITH CHECK (public.is_super_admin());
CREATE POLICY "super delete company" ON public.companies FOR DELETE TO authenticated USING (public.is_super_admin());

-- Seed IWIP with existing settings
INSERT INTO public.companies (code, name, logo_url, cover_url, theme_color)
SELECT 'IWIP001', 'PT IWIP', s.logo_url, s.cover_url, s.theme_color FROM (SELECT 1) x LEFT JOIN public.app_settings s ON s.id = 1;

INSERT INTO public.company_members (user_id, company_id)
SELECT u.id, (SELECT id FROM public.companies WHERE code = 'IWIP001') FROM auth.users u ON CONFLICT DO NOTHING;
INSERT INTO public.platform_admins (user_id) SELECT user_id FROM public.user_roles WHERE role = 'admin' ON CONFLICT DO NOTHING;

-- company_id columns
DO $$ DECLARE t text; iwip uuid := (SELECT id FROM public.companies WHERE code = 'IWIP001'); BEGIN
  FOREACH t IN ARRAY ARRAY['trainers','materials','schedules','schedule_sessions','session_history','evaluations'] LOOP
    EXECUTE format('ALTER TABLE public.%I ADD COLUMN company_id uuid REFERENCES public.companies(id) ON DELETE CASCADE', t);
    EXECUTE format('UPDATE public.%I SET company_id = %L', t, iwip);
    EXECUTE format('ALTER TABLE public.%I ALTER COLUMN company_id SET NOT NULL', t);
    EXECUTE format('CREATE INDEX ON public.%I(company_id)', t);
    IF t <> 'evaluations' THEN
      EXECUTE format('ALTER TABLE public.%I ALTER COLUMN company_id SET DEFAULT public.current_company_id()', t);
    END IF;
  END LOOP;
END $$;

ALTER TABLE public.evaluations ADD COLUMN categories text[] NOT NULL DEFAULT '{}';
UPDATE public.evaluations SET categories = ARRAY[category] WHERE category IS NOT NULL AND category <> '';

-- Replace policies
DROP POLICY IF EXISTS "admin all trainers" ON public.trainers;
DROP POLICY IF EXISTS "public read trainers" ON public.trainers;
DROP POLICY IF EXISTS "admin all materials" ON public.materials;
DROP POLICY IF EXISTS "admin all schedules" ON public.schedules;
DROP POLICY IF EXISTS "admin all schedule_sessions" ON public.schedule_sessions;
DROP POLICY IF EXISTS "public read today sessions" ON public.schedule_sessions;
DROP POLICY IF EXISTS "admin all session_history" ON public.session_history;
DROP POLICY IF EXISTS "admin reads" ON public.evaluations;
DROP POLICY IF EXISTS "admin deletes" ON public.evaluations;
DROP POLICY IF EXISTS "anyone submits" ON public.evaluations;

DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['trainers','materials','schedules','schedule_sessions','session_history'] LOOP
    EXECUTE format('CREATE POLICY "company admin all" ON public.%I FOR ALL TO authenticated USING (company_id = public.current_company_id() AND public.has_role(auth.uid(), ''admin'')) WITH CHECK (company_id = public.current_company_id() AND public.has_role(auth.uid(), ''admin''))', t);
  END LOOP;
END $$;

CREATE POLICY "public read trainers of active company" ON public.trainers FOR SELECT TO anon
  USING (EXISTS (SELECT 1 FROM public.companies c WHERE c.id = company_id AND c.is_active));
CREATE POLICY "public read today sessions" ON public.schedule_sessions FOR SELECT TO anon
  USING (session_date = ((now() AT TIME ZONE 'Asia/Jakarta'))::date);

CREATE POLICY "company admin reads" ON public.evaluations FOR SELECT TO authenticated
  USING (company_id = public.current_company_id() AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "company admin deletes" ON public.evaluations FOR DELETE TO authenticated
  USING (company_id = public.current_company_id() AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "anyone submits" ON public.evaluations FOR INSERT TO anon, authenticated
  WITH CHECK (char_length(COALESCE(comment, '')) <= 1000
    AND EXISTS (SELECT 1 FROM public.companies c WHERE c.id = company_id AND c.is_active)
    AND EXISTS (SELECT 1 FROM public.trainers t WHERE t.id = trainer_id AND t.company_id = evaluations.company_id));

-- New signup: create company from metadata, user becomes its admin
CREATE OR REPLACE FUNCTION public.handle_new_user_role() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE cname text; ccode text; cid uuid; base text;
BEGIN
  cname := COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'company_name'), ''), 'Perusahaan Baru');
  base := upper(left(regexp_replace(regexp_replace(cname, '^(PT|CV)\.?\s+', '', 'i'), '[^A-Za-z0-9]', '', 'g'), 4));
  IF base = '' THEN base := 'COMP'; END IF;
  LOOP
    ccode := base || lpad((floor(random() * 1000))::int::text, 3, '0');
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.companies WHERE code = ccode);
  END LOOP;
  INSERT INTO public.companies (code, name) VALUES (ccode, cname) RETURNING id INTO cid;
  INSERT INTO public.company_members (user_id, company_id) VALUES (NEW.id, cid);
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin') ON CONFLICT DO NOTHING;
  RETURN NEW;
END $$;