import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, ExternalLink } from "lucide-react";
import { useState } from "react";
import { CopyButton } from "@/components/passage-bits";
import { Button } from "@/components/ui/button";
import { getBookPage, getPageTranslation } from "@/lib/library.functions";
import {
  isReadingLanguage,
  READING_LANGUAGES,
  type ReadingLanguage,
  type TranslationLanguage,
} from "@/lib/translation";
import { formatReference } from "@/lib/research-types";

type PageSearch = { seq?: number; v?: number; p?: number; lang?: ReadingLanguage };

const pageQuery = (bookId: string, s: PageSearch) =>
  queryOptions({
    queryKey: ["book-page", bookId, s.seq ?? null, s.v ?? null, s.p ?? null],
    queryFn: async () => {
      const data: { bookId: string; seq?: number; volume?: number; page?: number } = { bookId };
      if (s.seq !== undefined) data.seq = s.seq;
      if (s.v !== undefined) data.volume = s.v;
      if (s.p !== undefined) data.page = s.p;
      const res = await getBookPage({ data });
      if (!res.book) throw notFound();
      return { ...res, book: res.book };
    },
  });

function num(v: unknown): number | undefined {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  return Number.isInteger(n) && n >= 0 ? n : undefined;
}

export const Route = createFileRoute("/library/$bookId")({
  staticData: { sitemap: true },
  validateSearch: (s: Record<string, unknown>): PageSearch => {
    const out: PageSearch = {};
    const seq = num(s["seq"]);
    const v = num(s["v"]);
    const p = num(s["p"]);
    if (seq !== undefined && seq > 0) out.seq = seq;
    if (v !== undefined) out.v = v;
    if (p !== undefined) out.p = p;
    const lang = s["lang"];
    if (isReadingLanguage(lang) && lang !== "ar") out.lang = lang;
    return out;
  },
  loaderDeps: ({ search }) => ({ seq: search.seq, v: search.v, p: search.p }),
  loader: ({ context, params, deps }) => {
    const s: PageSearch = {};
    if (deps.seq !== undefined) s.seq = deps.seq;
    if (deps.v !== undefined) s.v = deps.v;
    if (deps.p !== undefined) s.p = deps.p;
    return context.queryClient.ensureQueryData(pageQuery(params.bookId, s));
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: `${loaderData.book.titleEn} — Ibn Taymiyyah Digital Library` },
          {
            name: "description",
            content: `${loaderData.book.description} Read it page by page in Arabic, English, Urdu or Hindi.`,
          },
          {
            property: "og:title",
            content: `${loaderData.book.titleEn} — ${loaderData.book.titleAr}`,
          },
          { property: "og:description", content: loaderData.book.description },
          { property: "og:type", content: "book" },
          { name: "twitter:card", content: "summary_large_image" },
        ]
      : [{ title: "Book — Ibn Taymiyyah Digital Library" }, { name: "robots", content: "noindex" }],
  }),
  component: BookPage,
  errorComponent: () => (
    <p className="p-8 text-center">This page could not be loaded. Please refresh.</p>
  ),
  notFoundComponent: () => (
    <div className="p-10 text-center">
      <p className="text-lg">This book is not in the library.</p>
      <Link to="/library" className="mt-3 inline-block text-primary underline">
        Back to the library
      </Link>
    </div>
  ),
});

function BookPage() {
  const navigate = Route.useNavigate();
  const data = Route.useLoaderData();
  const { book, volumes, page } = data;
  const lang: ReadingLanguage = Route.useSearch().lang ?? "ar";
  const withLang = (s: { seq?: number; v?: number; p?: number }): PageSearch =>
    lang === "ar" ? s : { ...s, lang };
  const [vol, setVol] = useState("");
  const [pg, setPg] = useState("");
  const edition = [book.editor ? `ed. ${book.editor}` : null, book.publisher, book.edition]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <Link to="/library" className="text-sm text-primary underline-offset-4 hover:underline">
        ← Digital Library
      </Link>
      <p
        dir="rtl"
        lang="ar"
        className="mt-4 text-3xl leading-relaxed [font-family:var(--font-arabic)]"
      >
        {book.titleAr}
      </p>
      <h1 className="text-4xl font-semibold">{book.titleEn}</h1>
      <p className="mt-2 text-muted-foreground">{book.description}</p>
      <p dir="auto" className="mt-2 text-sm">
        <span className="font-semibold">Edition: </span>
        {edition || "Not recorded"}
      </p>
      {book.sourceUrl && (
        <a
          href={book.sourceUrl}
          target="_blank"
          rel="noreferrer"
          className="mt-1 inline-flex items-center gap-1 text-sm text-primary underline-offset-4 hover:underline"
        >
          View this edition at al-Maktaba al-Shamela <ExternalLink className="size-3.5" />
        </a>
      )}

      <section className="mt-6 rounded-xl border border-border bg-card p-4">
        <h2 className="text-xl font-semibold">Volumes</h2>
        <div className="mt-2 flex flex-wrap gap-2">
          {volumes.map((v) => (
            <Link
              key={v.volume}
              from={Route.fullPath}
              to="."
              search={withLang({ seq: v.firstSeq })}
              className={`rounded-md border px-3 py-1 text-sm ${
                page?.volume === v.volume
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border hover:border-gold"
              }`}
              title={`Pages ${v.firstPage}–${v.lastPage}`}
            >
              {v.volume}
            </Link>
          ))}
        </div>
        <form
          className="mt-4 flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const v = Number(vol);
            const p = Number(pg);
            if (!Number.isInteger(v) || !Number.isInteger(p) || !vol || !pg) return;
            void navigate({ to: ".", search: withLang({ v, p }) });
          }}
        >
          <label className="text-sm">
            <span className="block text-muted-foreground">Volume</span>
            <input
              inputMode="numeric"
              value={vol}
              onChange={(e) => setVol(e.target.value)}
              className="w-20 rounded-md border border-input bg-background px-2 py-1.5"
            />
          </label>
          <label className="text-sm">
            <span className="block text-muted-foreground">Page</span>
            <input
              inputMode="numeric"
              value={pg}
              onChange={(e) => setPg(e.target.value)}
              className="w-24 rounded-md border border-input bg-background px-2 py-1.5"
            />
          </label>
          <Button type="submit" variant="outline">
            Go to page
          </Button>
        </form>
      </section>

      {page ? (
        <section className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-2xl font-semibold">
              Volume {page.volume}, page {page.page}
            </h2>
            <div className="flex flex-wrap gap-2">
              <CopyButton text={formatReference(page)} label="Copy reference" />
              <CopyButton text={page.content} label="Copy text" />
            </div>
          </div>
          {page.section && (
            <p dir="rtl" className="mt-1 text-muted-foreground [font-family:var(--font-arabic)]">
              {page.section}
            </p>
          )}
          <div role="group" aria-label="Reading language" className="mt-4 flex flex-wrap gap-2">
            {READING_LANGUAGES.map((l) => (
              <Link
                key={l.code}
                from={Route.fullPath}
                to="."
                search={l.code === "ar" ? { seq: page.seq } : { seq: page.seq, lang: l.code }}
                resetScroll={false}
                aria-current={lang === l.code ? "true" : undefined}
                title={l.name}
                className={`rounded-md border px-3 py-1.5 text-sm font-medium ${
                  lang === l.code
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card hover:border-gold"
                }`}
              >
                {l.label}
              </Link>
            ))}
          </div>
          {lang === "ar" ? (
            <div className="arabic-text mt-4 whitespace-pre-line rounded-xl border border-border bg-card p-5 shadow-soft sm:p-8">
              {page.content}
            </div>
          ) : (
            <TranslatedPage
              key={`${page.id}-${lang}`}
              passageId={page.id}
              language={lang}
              original={page.content}
            />
          )}
          <p className="mt-2 text-xs text-muted-foreground">
            Numbered notes and text below a line of underscores are the editor's footnotes, not Ibn
            Taymiyyah's words. No scanned page image is available for this page.
          </p>
          <div className="mt-4 flex justify-between gap-2">
            {page.seq > 1 ? (
              <Button asChild variant="outline">
                <Link from={Route.fullPath} to="." search={withLang({ seq: page.seq - 1 })}>
                  <ChevronLeft />
                  Previous page
                </Link>
              </Button>
            ) : (
              <span />
            )}
            {page.seq < book.pageCount && (
              <Button asChild variant="outline">
                <Link from={Route.fullPath} to="." search={withLang({ seq: page.seq + 1 })}>
                  Next page
                  <ChevronRight />
                </Link>
              </Button>
            )}
          </div>
        </section>
      ) : (
        <p role="alert" className="mt-6 rounded-lg border border-gold bg-gold-soft/50 p-4">
          This edition has no stored page for that volume and page number. Check the volume's page
          range above, or note that other printings number their pages differently.
        </p>
      )}
    </div>
  );
}

function TranslatedPage({
  passageId,
  language,
  original,
}: {
  passageId: number;
  language: TranslationLanguage;
  original: string;
}) {
  const info = READING_LANGUAGES.find((l) => l.code === language);
  const q = useQuery({
    queryKey: ["page-translation", passageId, language],
    queryFn: () => getPageTranslation({ data: { passageId, language } }),
    staleTime: Infinity,
    retry: false,
  });
  const result = q.data;
  const failed = q.isError || (result && !result.ok);

  return (
    <div className="mt-4">
      <p className="rounded-md border border-gold bg-gold-soft/50 px-3 py-2 text-sm">
        {info?.name} translation made by AI from the Arabic below. It is not Ibn Taymiyyah's own
        wording and may contain mistakes: quote and cite from the Arabic text.
      </p>
      {q.isPending ? (
        <p
          role="status"
          className="mt-3 rounded-xl border border-border bg-card p-5 text-muted-foreground sm:p-8"
        >
          The website is translating this page into {info?.name}… This takes a little while the
          first time, then it is saved for every reader.
        </p>
      ) : failed ? (
        <div role="alert" className="mt-3 rounded-xl border border-border bg-card p-5 sm:p-8">
          <p>
            {result && !result.ok
              ? result.error
              : "This page could not be translated. Please try again."}
          </p>
          <Button type="button" variant="outline" className="mt-3" onClick={() => void q.refetch()}>
            Try again
          </Button>
        </div>
      ) : result?.ok ? (
        <>
          <div className="mt-3 flex justify-end">
            <CopyButton text={result.content} label="Copy translation" />
          </div>
          <div
            dir={info?.dir}
            lang={language}
            className={`mt-2 whitespace-pre-line rounded-xl border border-border bg-card p-5 shadow-soft sm:p-8 ${
              language === "ur"
                ? "urdu-text"
                : language === "hi"
                  ? "hindi-text"
                  : "text-lg leading-8"
            }`}
          >
            {result.content}
          </div>
        </>
      ) : null}
      <details className="mt-4 rounded-xl border border-border bg-card">
        <summary className="cursor-pointer px-5 py-3 font-semibold">Original Arabic text</summary>
        <div className="arabic-text whitespace-pre-line border-t border-border p-5 sm:p-8">
          {original}
        </div>
      </details>
    </div>
  );
}
