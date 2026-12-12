import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2 } from "lucide-react";
import { useState } from "react";
import { CopyButton, MarkedText, OpenPageLink } from "@/components/passage-bits";
import { Button } from "@/components/ui/button";
import { getBookPage, listBooks, searchPassages } from "@/lib/library.functions";
import { formatReference, type BookInfo, type Passage } from "@/lib/research-types";

const booksQuery = queryOptions({ queryKey: ["books"], queryFn: () => listBooks() });

export const Route = createFileRoute("/compare")({
  loader: ({ context }) => context.queryClient.ensureQueryData(booksQuery),
  head: () => ({
    meta: [
      { title: "Compare Texts — Passages From Ibn Taymiyyah's Books Side by Side" },
      {
        name: "description",
        content: "Place two passages from different books of Ibn Taymiyyah side by side to compare his wording.",
      },
      { property: "og:title", content: "Compare Passages From Ibn Taymiyyah's Books" },
      { property: "og:description", content: "Compare his wording across books, side by side." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ComparePage,
  errorComponent: () => <p className="p-8 text-center">This page could not be loaded. Please refresh.</p>,
  notFoundComponent: () => <p className="p-8 text-center">Page not found.</p>,
});

function Side({ label, books }: { label: string; books: BookInfo[] }) {
  const loadPage = useServerFn(getBookPage);
  const runSearch = useServerFn(searchPassages);
  const [book, setBook] = useState(books[0]?.id ?? "");
  const [vol, setVol] = useState("");
  const [pg, setPg] = useState("");
  const [q, setQ] = useState("");
  const [passage, setPassage] = useState<Passage | null>(null);
  const [missing, setMissing] = useState(false);

  const page = useMutation({
    mutationFn: (d: { bookId: string; seq?: number; volume?: number; page?: number }) =>
      loadPage({ data: d }),
    onSuccess: (res) => {
      setPassage(res.page);
      setMissing(!res.page);
    },
  });
  const find = useMutation({
    mutationFn: (text: string) => runSearch({ data: { q: text, mode: "all" } }),
  });

  return (
    <section className="min-w-0 rounded-xl border border-border bg-card p-4">
      <h2 className="text-2xl font-semibold">{label}</h2>
      <form
        className="mt-3 flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const v = Number(vol);
          const p = Number(pg);
          if (!book || !vol || !pg || !Number.isInteger(v) || !Number.isInteger(p)) return;
          page.mutate({ bookId: book, volume: v, page: p });
        }}
      >
        <label className="min-w-0 flex-1 basis-40 text-sm">
          <span className="block font-medium">Book</span>
          <select
            value={book}
            onChange={(e) => setBook(e.target.value)}
            className="mt-1 w-full rounded-md border border-input bg-background px-2 py-2"
          >
            {books.map((b) => (
              <option key={b.id} value={b.id}>
                {b.titleEn}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="block font-medium">Vol.</span>
          <input
            inputMode="numeric"
            value={vol}
            onChange={(e) => setVol(e.target.value)}
            className="mt-1 w-16 rounded-md border border-input bg-background px-2 py-2"
          />
        </label>
        <label className="text-sm">
          <span className="block font-medium">Page</span>
          <input
            inputMode="numeric"
            value={pg}
            onChange={(e) => setPg(e.target.value)}
            className="mt-1 w-20 rounded-md border border-input bg-background px-2 py-2"
          />
        </label>
        <Button type="submit" variant="outline">
          Load
        </Button>
      </form>

      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (q.trim()) find.mutate(q.trim());
        }}
      >
        <label className="min-w-0 flex-1 text-sm">
          <span className="block font-medium">Or find a page by Arabic words</span>
          <input
            dir="rtl"
            lang="ar"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="mt-1 w-full rounded-md border border-input bg-background px-2 py-1.5 text-lg [font-family:var(--font-arabic)]"
          />
        </label>
        <Button type="submit" variant="outline" className="self-end">
          Find
        </Button>
      </form>

      {(page.isPending || find.isPending) && (
        <p role="status" className="mt-3 flex items-center gap-2 text-sm">
          <Loader2 className="size-4 animate-spin" /> Loading…
        </p>
      )}
      {(page.isError || find.isError || find.data?.error) && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          That could not be loaded. Please try again.
        </p>
      )}
      {find.data && !find.data.error && (
        <ul className="mt-3 max-h-64 space-y-2 overflow-y-auto rounded-md border border-border p-2">
          {find.data.hits.length === 0 && <li className="text-sm">No page contains all of these words.</li>}
          {find.data.hits.map((h) => (
            <li key={h.ref.id}>
              <button
                type="button"
                className="w-full rounded-md p-2 text-start hover:bg-accent"
                onClick={() => {
                  page.mutate({ bookId: h.ref.bookId, seq: h.ref.seq });
                  find.reset();
                }}
              >
                <span className="block text-xs font-semibold text-primary">
                  {h.ref.bookTitleEn}, vol. {h.ref.volume}, p. {h.ref.page}
                </span>
                <span dir="rtl" className="line-clamp-2 block text-right text-base [font-family:var(--font-arabic)]">
                  <MarkedText text={h.snippet.text} marks={h.snippet.marks} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {missing && (
        <p role="alert" className="mt-4 rounded-md border border-gold bg-gold-soft/50 p-3 text-sm">
          This edition has no stored page for that volume and page number.
        </p>
      )}
      {passage && (
        <div className="mt-4">
          <p className="font-semibold">
            {passage.bookTitleEn}, vol. {passage.volume}, p. {passage.page}
          </p>
          <div className="arabic-text mt-2 max-h-[34rem] overflow-y-auto whitespace-pre-line rounded-md bg-parchment p-4">
            {passage.content}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <CopyButton text={formatReference(passage)} label="Copy reference" />
            <OpenPageLink passage={passage} />
          </div>
        </div>
      )}
    </section>
  );
}

function ComparePage() {
  const { data: books } = useSuspenseQuery(booksQuery);
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-4xl font-semibold">Compare Texts</h1>
      <p className="mt-2 text-muted-foreground">
        Load a page on each side, by reference or by searching for Arabic words, and read them
        together.
      </p>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Side label="First passage" books={books} />
        <Side label="Second passage" books={books} />
      </div>
    </div>
  );
}
