import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { queryOptions } from "@tanstack/react-query";
import { Search, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { CopyButton, OpenPageLink, RefLine } from "@/components/passage-bits";
import { Button } from "@/components/ui/button";
import { listFeaturedQuotes } from "@/lib/library.functions";
import { formatReference } from "@/lib/research-types";

const quotesQuery = queryOptions({ queryKey: ["featured-quotes"], queryFn: () => listFeaturedQuotes() });

const PAGE_URL = "https://askibntammiyah.lovable.app/quotes";
const TITLE = "Ibn Taymiyyah Quotes — Checked Against His Books, With Sources";
const DESCRIPTION =
  "Well-known quotes of Ibn Taymiyyah in the original Arabic with English translation, each cut from the page of his book and given with book, volume and page.";

export const Route = createFileRoute("/quotes")({
  staticData: { sitemap: true },
  loader: ({ context }) => context.queryClient.ensureQueryData(quotesQuery),
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:url", content: PAGE_URL },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: PAGE_URL }],
  }),
  component: QuotesPage,
  errorComponent: () => <p className="p-8 text-center">The quotations could not be loaded. Please refresh.</p>,
  notFoundComponent: () => <p className="p-8 text-center">Page not found.</p>,
});

function QuotesPage() {
  const quotes = Route.useLoaderData();
  const navigate = useNavigate();
  const [q, setQ] = useState("");

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-4xl font-semibold">Ibn Taymiyyah Quotes, Checked Against His Books</h1>
      <p className="mt-2 text-muted-foreground">
        Many sayings are passed around under his name without a source. Each quotation below is
        shown in the wording of the stored page of his book, with the book, volume and page, so
        you can open the page and read it in context. The English is a translation made for this
        site, not his words.
      </p>

      <form
        className="mt-6 rounded-xl border border-border bg-card p-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!q.trim()) return;
          void navigate({ to: "/search", search: { q: q.trim() } });
        }}
      >
        <label htmlFor="quote-q" className="block text-sm font-medium">
          Looking for a particular quotation? Search its Arabic wording in every book
        </label>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <input
            id="quote-q"
            dir="rtl"
            lang="ar"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="مثال: يعلمون الحق ويرحمون الخلق"
            className="min-w-0 flex-1 rounded-md border border-input bg-background px-3 py-2.5 text-xl [font-family:var(--font-arabic)]"
          />
          <Button type="submit" size="lg">
            <Search />
            Search
          </Button>
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          Have a quote from elsewhere and want to know if it is really his?{" "}
          <Link to="/verify" className="font-medium text-primary underline-offset-4 hover:underline">
            <ShieldCheck className="mr-1 inline size-4" />
            Check it against his books
          </Link>
          .
        </p>
      </form>

      {quotes.length === 0 ? (
        <p className="mt-8 text-muted-foreground">No checked quotations are available right now.</p>
      ) : (
        <ol className="mt-8 space-y-6">
          {quotes.map((quote) => (
            <li key={quote.ref.id} className="rounded-xl border border-border bg-card p-5 shadow-soft">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{quote.topic}</h2>
              <blockquote
                dir="rtl"
                lang="ar"
                className="arabic-text mt-3 border-r-4 border-gold bg-parchment px-4 py-3"
              >
                {quote.arabic}
              </blockquote>
              <p className="mt-3 text-lg leading-relaxed">
                <span className="font-semibold text-muted-foreground">Translation: </span>
                {quote.translation}
              </p>
              {quote.note && <p className="mt-2 text-sm text-muted-foreground">Note: {quote.note}</p>}
              <p className="mt-3 text-sm">
                Source: <RefLine passage={quote.ref} />
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <CopyButton text={quote.arabic} label="Copy quotation" />
                <CopyButton text={formatReference(quote.ref)} label="Copy reference" />
                <OpenPageLink passage={quote.ref} />
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
