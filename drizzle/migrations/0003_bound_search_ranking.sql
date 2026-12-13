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
  WITH q AS (SELECT to_tsquery('simple', p_tsquery) AS q),
  cand AS MATERIALIZED (
    SELECT p.id, p.tsv
    FROM public.passages p, q
    WHERE p.tsv @@ q.q AND (p_book IS NULL OR p.book_id = p_book)
    LIMIT 1500
  ),
  ranked AS (
    SELECT c.id, ts_rank_cd(c.tsv, q.q, 1) AS rank
    FROM cand c, q
    ORDER BY rank DESC, c.id
    LIMIT LEAST(GREATEST(p_limit, 1), 50) OFFSET GREATEST(p_offset, 0)
  )
  SELECT p.id, p.book_id, p.volume, p.page, p.seq, p.section, p.content, r.rank
  FROM ranked r JOIN public.passages p ON p.id = r.id
  ORDER BY r.rank DESC, p.id;
$$;