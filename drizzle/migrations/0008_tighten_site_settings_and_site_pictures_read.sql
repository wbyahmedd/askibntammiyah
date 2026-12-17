DROP POLICY IF EXISTS "Anyone can read site settings" ON public.site_settings;
CREATE POLICY "Anyone can read appearance settings" ON public.site_settings
  FOR SELECT TO anon, authenticated
  USING (key IN ('logo_path', 'hero_background_path', 'page_background_path'));

DROP POLICY IF EXISTS "Anyone can view site pictures" ON storage.objects;
CREATE POLICY "Admins view site pictures" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'site-assets' AND (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));