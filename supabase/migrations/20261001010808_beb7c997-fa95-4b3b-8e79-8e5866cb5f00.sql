CREATE OR REPLACE FUNCTION public.handle_new_user_role()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE cname text; ccode text; cid uuid; base text;
BEGIN
  -- Accounts created by Super Admin carry company_id in app metadata (not user-editable)
  cid := NULLIF(NEW.raw_app_meta_data->>'company_id', '')::uuid;
  IF cid IS NOT NULL AND EXISTS (SELECT 1 FROM public.companies WHERE id = cid) THEN
    INSERT INTO public.company_members (user_id, company_id) VALUES (NEW.id, cid);
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin') ON CONFLICT DO NOTHING;
    RETURN NEW;
  END IF;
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
END $function$;

-- Remove only the comment text of selected evaluations (scores stay intact)
CREATE OR REPLACE FUNCTION public.clear_evaluation_comments(_ids uuid[])
 RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE n integer;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  UPDATE public.evaluations SET comment = NULL
  WHERE id = ANY(_ids)
    AND (public.is_super_admin()
         OR (company_id = public.current_company_id() AND public.has_role(auth.uid(), 'admin')));
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $function$;
REVOKE ALL ON FUNCTION public.clear_evaluation_comments(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.clear_evaluation_comments(uuid[]) TO authenticated;