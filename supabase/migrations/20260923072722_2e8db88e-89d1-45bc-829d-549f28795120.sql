CREATE TABLE public.trainers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  status text NOT NULL DEFAULT 'Aktif',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.trainers TO anon, authenticated;
GRANT ALL ON public.trainers TO service_role;
ALTER TABLE public.trainers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public access trainers" ON public.trainers FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

CREATE TABLE public.materials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  period text NOT NULL,
  start_time text NOT NULL,
  end_time text NOT NULL,
  sort_order int NOT NULL DEFAULT 0,
  role_key text NOT NULL,
  class_scope text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.materials TO anon, authenticated;
GRANT ALL ON public.materials TO service_role;
ALTER TABLE public.materials ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public access materials" ON public.materials FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

CREATE TABLE public.schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  start_date date NOT NULL,
  days int NOT NULL,
  class_count int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.schedules TO anon, authenticated;
GRANT ALL ON public.schedules TO service_role;
ALTER TABLE public.schedules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public access schedules" ON public.schedules FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

CREATE TABLE public.schedule_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  schedule_id uuid NOT NULL REFERENCES public.schedules(id) ON DELETE CASCADE,
  day_index int NOT NULL,
  session_date date NOT NULL,
  class_label text NOT NULL DEFAULT 'A',
  material_name text NOT NULL,
  period text NOT NULL,
  start_time text NOT NULL,
  end_time text NOT NULL,
  role_key text NOT NULL,
  sort_order int NOT NULL DEFAULT 0,
  trainer_id uuid REFERENCES public.trainers(id) ON DELETE SET NULL,
  trainer_name text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX schedule_sessions_schedule_idx ON public.schedule_sessions(schedule_id, day_index, class_label, sort_order);
CREATE INDEX schedule_sessions_date_idx ON public.schedule_sessions(session_date);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.schedule_sessions TO anon, authenticated;
GRANT ALL ON public.schedule_sessions TO service_role;
ALTER TABLE public.schedule_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public access schedule_sessions" ON public.schedule_sessions FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

CREATE TABLE public.session_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  schedule_id uuid NOT NULL REFERENCES public.schedules(id) ON DELETE CASCADE,
  session_id uuid REFERENCES public.schedule_sessions(id) ON DELETE SET NULL,
  session_date date,
  class_label text,
  material_name text,
  old_trainer_name text,
  new_trainer_name text,
  note text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.session_history TO anon, authenticated;
GRANT ALL ON public.session_history TO service_role;
ALTER TABLE public.session_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public access session_history" ON public.session_history FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

INSERT INTO public.trainers (name, status) VALUES
 ('Sukarno M. Nur','Aktif'),('Doni Payer','Aktif'),('Safrin','Aktif'),('Fadel M Intje','Aktif'),('Sutarmo Thalib','Aktif');

INSERT INTO public.materials (name, period, start_time, end_time, sort_order, role_key, class_scope) VALUES
 ('Safety Riding','pagi','07.00','08.00',1,'safety_post',NULL),
 ('K3 Umum','pagi','08.10','10.10',2,'k3',NULL),
 ('Perilaku Safety','pagi','10.10','11.00',3,'perilaku',NULL),
 ('Post Test Safety','pagi','11.00','11.50',4,'safety_post',NULL),
 ('Pembagian Makan Siang','pagi','11.50','12.00',5,'safety_post',NULL),
 ('Pengoperasian Alat Berat','siang','14.00','15.30',6,'alat_berat','A'),
 ('Bekerja di Ketinggian & Pengelasan','siang','14.00','15.30',7,'ketinggian_env','B'),
 ('Environmental','siang','15.30','16.30',8,'ketinggian_env','B');