import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { CopyButton, MarkedText, OpenPageLink, RefLine } from "@/components/passage-bits";
import { Button } from "@/components/ui/button";
import type { SearchMode } from "@/lib/arabic";
import { saveHistory } from "@/lib/history";
import { listBooks, searchPassages } from "@/lib/library.functions";
import { formatReference } from "@/lib/research-types";

type S = { q?: string; mode?: SearchMode; book?: string; o?: number };
const PAGE = 15;

const booksQuery = queryOptions({ queryKey: ["books"], queryFn: () => listBooks() });
const resultsQuery = (s: S) =>
  queryOptions({
    queryKey: ["search", s.q ?? "", s.mode ?? "phrase", s.book ?? "", s.o ?? 0],
    queryFn: async () => {
      if (!s.q) return { hits: [], hasMore: false, error: null as string | null };
      const data: { q: string; mode: SearchMode; book?: string; offset?: number } = {
        q: s.q,
        mode: s.mode ?? "phrase",
      };
      if (s.book) data.book = s.book;
      if (s.o) data.offset = s.o;
      return searchPassages({ data });
    },
  });

export const Route = createFileRoute("/search")({
  validateSearch: (s: Record<string, unknown>): S => {
    const out: S = {};
    const q = s["q"];
    const mode = s["mode"];
    const book = s["book"];
    const o = Number(s["o"]);
    if (typeof q === "string" && q.trim()) out.q = q.slice(0, 600);
    if (mode === "phrase" || mode === "all" || mode === "any") out.mode = mode;
    if (typeof book === "string" && book) out.book = book.slice(0, 80);
    if (Number.isInteger(o) && o > 0) out.o = Math.min(o, 2000);
    return out;
  },
  loaderDeps: ({ search }) => ({ q: search.q, mode: search.mode, book: search.book, o: search.o }),
  loader: async ({ context, deps }) => {
    const s: S = {};
    if (deps.q) s.q = deps.q;
    if (deps.mode) s.mode = deps.mode;
    if (deps.book) s.book = deps.book;
    if (deps.o) s.o = deps.o;
    await Promise.all([
      context.queryClient.ensureQueryData(booksQuery),
      context.queryClient.ensureQueryData(resultsQuery(s)),
    ]);
  },
  head: () => ({
    meta: [
      { title: "Search Quotations — Exact Arabic Text in Ibn Taymiyyah's Books" },
      {
        name: "description",
        content:
          "Search exact Arabic phrases and partial quotations across the books of Ibn Taymiyyah, with book, volume and page for every result.",
      },
      { property: "og:title", content: "Search Quotations in Ibn Taymiyyah's Books" },
      { property: "og:description", content: "Find exact Arabic statements with volume and page." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SearchPage,
  errorComponent: () => <p className="p-8 text-center">The search could not be loaded. Please refresh.</p>,
  notFoundComponent: () => <p className="p-8 text-center">Page not found.</p>,
});

const MODES: { value: SearchMode; label: string; hint: string }[] = [
  { value: "phrase", label: "Exact phrase", hint: "Words in this order, next to each other" },
  { value: "all", label: "All words", hint: "Every word on the same page" },
  { value: "any", label: "Any word", hint: "Pages ranked by how many words they contain" },
];

function SearchPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { user } = useAuth();
  const { data: books } = useSuspenseQuery(booksQuery);
  const { data: results } = useSuspenseQuery(resultsQuery(search));
  const [q, setQ] = useState(search.q ?? "");
  const [mode, setMode] = useState<SearchMode>(search.mode ?? "phrase");
  const [book, setBook] = useState(search.book ?? "");

  useEffect(() => {
    setQ(search.q ?? "");
  }, [search.q]);

  const offset = search.o ?? 0;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-4xl font-semibold">Search Quotations</h1>
      <p className="mt-2 text-muted-foreground">
        Search the Arabic text of every book. Vowel marks, hamza forms, ة/ه, ى/ي and the definite
        article are ignored, so spelling variants still match.
      </p>
      <form
        className="mt-6 space-y-3 rounded-xl border border-border bg-card p-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!q.trim()) return;
          const next: S = { q: q.trim(), mode };
          if (book) next.book = book;
          void saveHistory(user?.id, "search", q);
          void navigate({ to: ".", search: next });
        }}
      >
        <label htmlFor="search-q" className="block text-sm font-medium">
          Arabic word or phrase
        </label>
        <input
          id="search-q"
          dir="rtl"
          lang="ar"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="مثال: من غير تحريف ولا تعطيل"
          className="w-full rounded-md border border-input bg-background px-3 py-2.5 text-xl [font-family:var(--font-arabic)]"
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">
            <span className="block font-medium">Match</span>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as SearchMode)}
              className="mt-1 w-full rounded-md border border-input bg-background px-2 py-2"
            >
              {MODES.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label} — {m.hint}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            <span className="block font-medium">Book</span>
            <select
              value={book}
              onChange={(e) => setBook(e.target.value)}
              className="mt-1 w-full rounded-md border border-input bg-background px-2 py-2"
            >
              <option value="">All books</option>
              {books.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.titleEn}
                </option>
              ))}
            </select>
          </label>
        </div>
        <Button type="submit">
          <Search />
          Search
        </Button>
      </form>

      {search.q && (
        <section className="mt-8" aria-live="polite">
          {results.error ? (
            <p role="alert" className="rounded-lg border border-destructive/40 bg-card p-4">
              {results.error}
            </p>
          ) : results.hits.length === 0 ? (
            <p className="rounded-lg border border-border bg-card p-4">
              No page contains this {(search.mode ?? "phrase") === "phrase" ? "exact phrase" : "wording"}.
              Try fewer words, or switch to “All words”.
            </p>
          ) : (
            <>
              <h2 className="text-2xl font-semibold">
                Results {offset + 1}–{offset + results.hits.length}
              </h2>
              <ul className="mt-4 space-y-4">
                {results.hits.map((h) => (
                  <li key={h.ref.id} className="rounded-xl border border-border bg-card p-4 shadow-soft">
                    <p className="text-sm">
                      <RefLine passage={h.ref} />
                    </p>
                    <p className="arabic-text mt-2 whitespace-pre-line">
                      <MarkedText text={h.snippet.text} marks={h.snippet.marks} />
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <CopyButton text={formatReference(h.ref)} label="Copy reference" />
                      <OpenPageLink passage={h.ref} />
                    </div>
                  </li>
                ))}
              </ul>
              <div className="mt-6 flex justify-between">
                {offset > 0 ? (
                  <Button asChild variant="outline">
                    <Link
                      to="/search"
                      search={(prev) => {
                        const next: S = { ...prev };
                        const o = Math.max(0, offset - PAGE);
                        if (o > 0) next.o = o;
                        else delete next.o;
                        return next;
                      }}
                    >
                      Previous
                    </Link>
                  </Button>
                ) : (
                  <span />
                )}
                {results.hasMore && (
                  <Button asChild variant="outline">
                    <Link to="/search" search={(prev) => ({ ...prev, o: offset + PAGE })}>
                      More results
                    </Link>
                  </Button>
                )}
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
}
