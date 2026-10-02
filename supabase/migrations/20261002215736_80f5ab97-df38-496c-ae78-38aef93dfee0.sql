GRANT SELECT ON public.materials TO anon;
CREATE POLICY "public read active materials of active company" ON public.materials FOR SELECT TO anon
USING (is_active AND EXISTS (SELECT 1 FROM public.companies c WHERE c.id = materials.company_id AND c.is_active));