ALTER TABLE public.materials ADD COLUMN is_active boolean NOT NULL DEFAULT true, ADD COLUMN next_material_id uuid REFERENCES public.materials(id) ON DELETE SET NULL;

CREATE TYPE public.app_role AS ENUM ('admin','user');
CREATE TABLE public.user_roles (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, role app_role NOT NULL, UNIQUE(user_id, role));
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own roles" ON public.user_roles FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$ SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role=_role) $$;

-- First registered user becomes admin
CREATE OR REPLACE FUNCTION public.handle_new_user_role() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE role='admin') THEN
    INSERT INTO public.user_roles(user_id, role) VALUES (NEW.id, 'admin');
  ELSE
    INSERT INTO public.user_roles(user_id, role) VALUES (NEW.id, 'user');
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER on_auth_user_created_role AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user_role();

CREATE TABLE public.evaluations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trainer_id uuid REFERENCES public.trainers(id) ON DELETE SET NULL,
  trainer_name text NOT NULL,
  sentiment text NOT NULL CHECK (sentiment IN ('positif','negatif')),
  category text NOT NULL,
  comment text,
  rating int CHECK (rating BETWEEN 1 AND 5),
  material_name text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT INSERT ON public.evaluations TO anon, authenticated;
GRANT SELECT, DELETE ON public.evaluations TO authenticated;
GRANT ALL ON public.evaluations TO service_role;
ALTER TABLE public.evaluations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "anyone submits" ON public.evaluations FOR INSERT TO anon, authenticated WITH CHECK (char_length(coalesce(comment,'')) <= 1000);
CREATE POLICY "admin reads" ON public.evaluations FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));
CREATE POLICY "admin deletes" ON public.evaluations FOR DELETE TO authenticated USING (public.has_role(auth.uid(),'admin'));

-- Lock admin data to admins; public reads only what the evaluation page needs
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['app_settings','materials','schedule_sessions','schedules','session_history','trainers'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS "public access %s" ON public.%I', t, t);
    EXECUTE format('CREATE POLICY "admin all %s" ON public.%I FOR ALL TO authenticated USING (public.has_role(auth.uid(),''admin'')) WITH CHECK (public.has_role(auth.uid(),''admin''))', t, t);
  END LOOP;
END $$;
CREATE POLICY "public read trainers" ON public.trainers FOR SELECT TO anon USING (true);
CREATE POLICY "public read settings" ON public.app_settings FOR SELECT TO anon USING (true);
CREATE POLICY "public read today sessions" ON public.schedule_sessions FOR SELECT TO anon USING (session_date = (now() AT TIME ZONE 'Asia/Jakarta')::date);