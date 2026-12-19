import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import {
  buildTsQuery,
  findSpan,
  makeSnippet,
  orderedCoverage,
  allTokens,
  type SearchMode,
} from "./arabic";
import { FEATURED_QUOTES } from "./quotes";
import type { BookInfo, Passage, PassageRef } from "./research-types";

type Db = SupabaseClient<Database>;

/** Read-only client for the public library tables; build it per request. */
export function publicDb(): Db {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("Backend is not configured");
  return createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) {
          h.delete("Authorization");
        }
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

type BookRow = Database["public"]["Tables"]["books"]["Row"];

function toBook(r: BookRow): BookInfo {
  return {
    id: r.id,
    titleAr: r.title_ar,
    titleEn: r.title_en,
    subject: r.subject,
    description: r.description,
    editor: r.editor,
    publisher: r.publisher,
    edition: r.edition,
    sourceUrl: r.source_url,
    volumeCount: r.volume_count,
    pageCount: r.page_count,
  };
}

export async function fetchBooks(db: Db): Promise<BookInfo[]> {
  const { data, error } = await db.from("books").select("*").order("sort_order");
  if (error) throw new Error(error.message);
  return (data ?? []).map(toBook);
}

type RawPassage = {
  id: number;
  book_id: string;
  volume: number;
  page: number;
  seq: number;
  section: string | null;
  content: string;
};

export function attachBook(p: RawPassage, books: Map<string, BookInfo>): Passage {
  const b = books.get(p.book_id);
  return {
    id: p.id,
    bookId: p.book_id,
    bookTitleAr: b?.titleAr ?? p.book_id,
    bookTitleEn: b?.titleEn ?? p.book_id,
    volume: p.volume,
    page: p.page,
    seq: p.seq,
    section: p.section,
    editor: b?.editor ?? null,
    publisher: b?.publisher ?? null,
    edition: b?.edition ?? null,
    sourceUrl: b?.sourceUrl ?? null,
    content: p.content,
  };
}

export function toRef(p: Passage): PassageRef {
  const { content: _content, ...ref } = p;
  return ref;
}

export async function runSearch(
  db: Db,
  tsquery: string,
  opts: { book?: string | null; limit?: number; offset?: number } = {},
): Promise<RawPassage[]> {
  const args: Database["public"]["Functions"]["search_passages"]["Args"] = {
    p_tsquery: tsquery,
    p_limit: opts.limit ?? 20,
    p_offset: opts.offset ?? 0,
  };
  if (opts.book) args.p_book = opts.book;
  const { data, error } = await db.rpc("search_passages", args);
  if (error) throw new Error(error.message);
  return (data ?? []) as RawPassage[];
}

export type SearchHit = {
  ref: PassageRef;
  snippet: { text: string; marks: [number, number][] };
};

export async function searchLibrary(
  db: Db,
  input: { q: string; mode: SearchMode; book?: string | null; offset?: number; limit?: number },
): Promise<{ hits: SearchHit[]; hasMore: boolean; books: BookInfo[] }> {
  const tsq = buildTsQuery(input.q, input.mode);
  if (!tsq) return { hits: [], hasMore: false, books: await fetchBooks(db) };
  const limit = input.limit ?? 15;
  const [rows, books] = await Promise.all([
    runSearch(db, tsq, { book: input.book ?? null, limit: limit + 1, offset: input.offset ?? 0 }),
    fetchBooks(db),
  ]);
  const map = new Map(books.map((b) => [b.id, b]));
  const hits = rows.slice(0, limit).map((r) => {
    const p = attachBook(r, map);
    return { ref: toRef(p), snippet: makeSnippet(p.content, input.q) };
  });
  return { hits, hasMore: rows.length > limit, books };
}

export async function fetchPage(
  db: Db,
  where: { bookId: string; seq?: number; volume?: number; page?: number },
  knownBooks?: Promise<BookInfo[]>,
): Promise<Passage | null> {
  let q = db
    .from("passages")
    .select("id, book_id, volume, page, seq, section, content")
    .eq("book_id", where.bookId);
  if (where.seq !== undefined) q = q.eq("seq", where.seq);
  else if (where.volume !== undefined && where.page !== undefined)
    q = q.eq("volume", where.volume).eq("page", where.page);
  else q = q.eq("seq", 1);
  const [{ data, error }, books] = await Promise.all([
    q.order("seq").limit(1),
    knownBooks ?? fetchBooks(db),
  ]);
  if (error) throw new Error(error.message);
  const row = data?.[0];
  if (!row) return null;
  return attachBook(row, new Map(books.map((b) => [b.id, b])));
}

export type VolumeInfo = {
  volume: number;
  firstPage: number;
  lastPage: number;
  firstSeq: number;
  pageCount: number;
};

export async function fetchVolumes(db: Db, bookId: string): Promise<VolumeInfo[]> {
  const { data, error } = await db.rpc("book_volumes", { p_book: bookId });
  if (error) throw new Error(error.message);
  return (data ?? []).map((v) => ({
    volume: v.volume,
    firstPage: v.first_page,
    lastPage: v.last_page,
    firstSeq: v.first_seq,
    pageCount: v.page_count,
  }));
}

export type VerifyStatus = "verbatim" | "variant" | "close" | "partial" | "not_found";

export type VerifyMatch = {
  ref: PassageRef;
  status: VerifyStatus;
  coverage: number;
  /** The page's own wording when the quotation was found on it. */
  matchedText: string | null;
  snippet: { text: string; marks: [number, number][] };
};

/** Checks a pasted quotation against the stored pages. No AI involved. */
export async function verifyQuotation(
  db: Db,
  quote: string,
): Promise<{ status: VerifyStatus; matches: VerifyMatch[] }> {
  const tokens = allTokens(quote);
  if (tokens.length < 3) return { status: "not_found", matches: [] };
  const books = new Map((await fetchBooks(db)).map((b) => [b.id, b]));
  const build = (r: RawPassage, status: VerifyStatus, coverage: number): VerifyMatch => {
    const p = attachBook(r, books);
    const span = findSpan(p.content, quote);
    return {
      ref: toRef(p),
      status: span ? "verbatim" : status,
      coverage,
      matchedText: span?.text ?? null,
      snippet: makeSnippet(p.content, quote),
    };
  };

  const phrase = buildTsQuery(quote, "phrase");
  if (phrase) {
    const rows = await runSearch(db, phrase, { limit: 10 });
    if (rows.length > 0) {
      const matches = rows.map((r) => build(r, "variant", 1));
      const status = matches.some((m) => m.status === "verbatim") ? "verbatim" : "variant";
      return { status, matches };
    }
  }

  // Not found as one run of words: look for pages sharing parts of it.
  const queries = new Set<string>();
  const window = 4;
  if (tokens.length >= window) {
    for (const at of [0, Math.floor((tokens.length - window) / 2), tokens.length - window]) {
      queries.add(tokens.slice(at, at + window).join(" <-> "));
    }
  }
  const distinctive = [...new Set(tokens.filter((t) => t.length >= 4))]
    .sort((a, b) => b.length - a.length)
    .slice(0, 6);
  if (distinctive.length >= 3) queries.add(distinctive.join(" & "));
  // Common short words match almost every page and make the search too slow, so only rarer words are used here.
  if (distinctive.length >= 2) queries.add(distinctive.join(" | "));

  const found = new Map<number, RawPassage>();
  const lists = await Promise.all(
    [...queries].map((q) => runSearch(db, q, { limit: 6 }).catch(() => [])),
  );
  for (const list of lists) for (const r of list) found.set(r.id, r);

  const scored = [...found.values()]
    .map((r) => ({ r, cov: orderedCoverage(quote, r.content) }))
    .filter((x) => x.cov >= 0.5)
    .sort((a, b) => b.cov - a.cov)
    .slice(0, 6);
  if (scored.length === 0) return { status: "not_found", matches: [] };
  const matches = scored.map((x) => build(x.r, x.cov >= 0.85 ? "close" : "partial", x.cov));
  return { status: matches[0]?.status ?? "not_found", matches };
}

export type FeaturedQuote = {
  ref: PassageRef;
  /** The page's own wording, cut from the stored text. */
  arabic: string;
  translation: string;
  topic: string;
  note: string | null;
};

/** Curated quotations for /quotes; each is shown only when its wording is on the stored page. */
export async function fetchFeaturedQuotes(db: Db): Promise<FeaturedQuote[]> {
  const [books, { data: pages, error }] = await Promise.all([
    fetchBooks(db),
    db
      .from("passages")
      .select("id, book_id, volume, page, seq, section, content")
      .or(
        FEATURED_QUOTES.map(
          (spec) => `and(book_id.eq.${spec.bookId},volume.eq.${spec.volume},page.eq.${spec.page})`,
        ).join(","),
      )
      .order("seq"),
  ]);
  if (error) throw new Error(error.message);
  const map = new Map(books.map((b) => [b.id, b]));
  const out: FeaturedQuote[] = [];
  FEATURED_QUOTES.forEach((spec) => {
    const row = pages?.find(
      (p) => p.book_id === spec.bookId && p.volume === spec.volume && p.page === spec.page,
    );
    if (!row) return;
    const span = findSpan(row.content, spec.phrase);
    if (!span) return;
    out.push({
      ref: toRef(attachBook(row, map)),
      arabic: span.text,
      translation: spec.translation,
      topic: spec.topic,
      note: spec.note ?? null,
    });
  });
  return out;
}
