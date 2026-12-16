CREATE POLICY "Anyone can view site pictures" ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id = 'site-assets');

CREATE TABLE public.answer_cache (
  key text PRIMARY KEY,
  question text NOT NULL,
  language text NOT NULL,
  answer jsonb NOT NULL,
  hits integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.answer_cache TO service_role;
ALTER TABLE public.answer_cache ENABLE ROW LEVEL SECURITY;