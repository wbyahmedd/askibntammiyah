CREATE TABLE public.passage_translations (
  passage_id bigint NOT NULL REFERENCES public.passages(id) ON DELETE CASCADE,
  language text NOT NULL CHECK (language IN ('en','ur','hi')),
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (passage_id, language)
);
GRANT SELECT ON public.passage_translations TO anon, authenticated;
GRANT ALL ON public.passage_translations TO service_role;
ALTER TABLE public.passage_translations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read page translations" ON public.passage_translations FOR SELECT TO anon, authenticated USING (true);