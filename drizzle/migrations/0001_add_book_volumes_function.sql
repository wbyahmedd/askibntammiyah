CREATE OR REPLACE FUNCTION public.book_volumes(p_book text)
RETURNS TABLE (volume integer, first_page integer, last_page integer, first_seq integer, page_count integer)
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT p.volume, min(p.page)::int, max(p.page)::int, min(p.seq)::int, count(*)::int
  FROM public.passages p
  WHERE p.book_id = p_book
  GROUP BY p.volume
  ORDER BY p.volume;
$$;
GRANT EXECUTE ON FUNCTION public.book_volumes(text) TO anon, authenticated, service_role;