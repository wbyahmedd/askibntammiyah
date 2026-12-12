CREATE OR REPLACE FUNCTION public.normalize_ar(t text)
RETURNS text
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = public
AS $$
  SELECT regexp_replace(
    regexp_replace(
      translate(
        regexp_replace(t, '[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]', '', 'g'),
        'آأإٱىةؤئیکہ', 'اااايهوييكه'
      ),
      '[^ء-ي0-9]+', ' ', 'g'
    ),
    '(^|\s)(وال|بال|كال|فال|ال|لل)(?=\S{3})', '\1', 'g'
  );
$$;

CREATE TABLE public.books (
  id text PRIMARY KEY,
  title_ar text NOT NULL,
  title_en text NOT NULL,
  subject text NOT NULL DEFAULT 'General',
  description text NOT NULL DEFAULT '',
  editor text,
  publisher text,
  edition text,
  source_url text,
  source_uri text,
  volume_count integer NOT NULL DEFAULT 1,
  page_count integer NOT NULL DEFAULT 0,
  sort_order integer NOT NULL DEFAULT 100,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.books TO anon, authenticated;
GRANT ALL ON public.books TO service_role;
ALTER TABLE public.books ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read books" ON public.books FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE public.passages (
  id bigint PRIMARY KEY,
  book_id text NOT NULL REFERENCES public.books(id) ON DELETE CASCADE,
  volume integer NOT NULL,
  page integer NOT NULL,
  seq integer NOT NULL,
  section text,
  content text NOT NULL,
  tsv tsvector GENERATED ALWAYS AS (to_tsvector('simple', public.normalize_ar(content))) STORED
);
CREATE INDEX passages_book_seq_idx ON public.passages (book_id, seq);
CREATE INDEX passages_book_vol_page_idx ON public.passages (book_id, volume, page);
CREATE INDEX passages_tsv_idx ON public.passages USING gin (tsv);
GRANT SELECT, INSERT ON public.passages TO anon, authenticated;
GRANT ALL ON public.passages TO service_role;
ALTER TABLE public.passages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read passages" ON public.passages FOR SELECT TO anon, authenticated USING (true);

CREATE OR REPLACE FUNCTION public.search_passages(
  p_tsquery text,
  p_book text DEFAULT NULL,
  p_limit integer DEFAULT 20,
  p_offset integer DEFAULT 0
)
RETURNS TABLE (
  id bigint, book_id text, volume integer, page integer, seq integer,
  section text, content text, rank real
)
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT p.id, p.book_id, p.volume, p.page, p.seq, p.section, p.content,
         ts_rank_cd(p.tsv, q, 1) AS rank
  FROM public.passages p, to_tsquery('simple', p_tsquery) q
  WHERE p.tsv @@ q AND (p_book IS NULL OR p.book_id = p_book)
  ORDER BY rank DESC, p.id
  LIMIT LEAST(GREATEST(p_limit, 1), 50) OFFSET GREATEST(p_offset, 0);
$$;
GRANT EXECUTE ON FUNCTION public.search_passages(text, text, integer, integer) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.normalize_ar(text) TO anon, authenticated, service_role;

CREATE TABLE public.conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  title text NOT NULL,
  language text NOT NULL DEFAULT 'en',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX conversations_user_idx ON public.conversations (user_id, updated_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.conversations TO authenticated;
GRANT ALL ON public.conversations TO service_role;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own conversations select" ON public.conversations FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Own conversations insert" ON public.conversations FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Own conversations update" ON public.conversations FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Own conversations delete" ON public.conversations FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

CREATE TABLE public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  role text NOT NULL,
  content text NOT NULL DEFAULT '',
  answer jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX messages_conversation_idx ON public.messages (conversation_id, created_at);
CREATE INDEX messages_user_idx ON public.messages (user_id);
GRANT SELECT, INSERT, DELETE ON public.messages TO authenticated;
GRANT ALL ON public.messages TO service_role;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own messages select" ON public.messages FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Own messages insert" ON public.messages FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()) AND conversation_id IN (SELECT id FROM public.conversations WHERE user_id = (select auth.uid())));
CREATE POLICY "Own messages delete" ON public.messages FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

CREATE TABLE public.research_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  kind text NOT NULL,
  query text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX research_history_user_idx ON public.research_history (user_id, created_at DESC);
GRANT SELECT, INSERT, DELETE ON public.research_history TO authenticated;
GRANT ALL ON public.research_history TO service_role;
ALTER TABLE public.research_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own history select" ON public.research_history FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Own history insert" ON public.research_history FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Own history delete" ON public.research_history FOR DELETE TO authenticated USING (user_id = (select auth.uid()));