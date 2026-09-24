ALTER TABLE public.trainers ADD COLUMN IF NOT EXISTS photo_url text;
CREATE TABLE public.app_settings (
  id integer PRIMARY KEY DEFAULT 1,
  logo_url text,
  cover_url text,
  theme_color text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT single_row CHECK (id = 1)
);
GRANT SELECT, INSERT, UPDATE ON public.app_settings TO anon, authenticated;
GRANT ALL ON public.app_settings TO service_role;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public access app_settings" ON public.app_settings FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
INSERT INTO public.app_settings (id) VALUES (1) ON CONFLICT DO NOTHING;