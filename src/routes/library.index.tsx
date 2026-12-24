import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions } from "@tanstack/react-query";
import { listBooks } from "@/lib/library.functions";

const booksQuery = queryOptions({ queryKey: ["books"], queryFn: () => listBooks() });

export const Route = createFileRoute("/library/")({
  staticData: { sitemap: true },
  loader: ({ context }) => context.queryClient.ensureQueryData(booksQuery),
  head: () => ({
    meta: [
      { title: "Digital Library — Books of Ibn Taymiyyah" },
      {
        name: "description",
        content:
          "Browse the digitized books of Ibn Taymiyyah: Majmu' al-Fatawa, Minhaj al-Sunnah, Dar' Ta'arud and more, page by page with edition details.",
      },
      { property: "og:title", content: "Digital Library — Books of Ibn Taymiyyah" },
      {
        property: "og:description",
        content: "Browse his books page by page with edition details.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LibraryPage,
  errorComponent: () => (
    <p className="p-8 text-center">The library could not be loaded. Please refresh.</p>
  ),
  notFoundComponent: () => <p className="p-8 text-center">Page not found.</p>,
});

function LibraryPage() {
  const books = Route.useLoaderData();
  const pageTotal = books.reduce((total, book) => total + book.pageCount, 0);
  const volumeTotal = books.reduce((total, book) => total + book.volumeCount, 0);
  const subjects = [...new Set(books.map((b) => b.subject))];
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-4xl font-semibold">Digital Library</h1>
      <p className="mt-2 max-w-3xl text-muted-foreground">
        {books.length} books · {volumeTotal.toLocaleString("en")} available volumes ·{" "}
        {pageTotal.toLocaleString("en")} digitized pages.
      </p>
      <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
        Counts include distinct volume-and-page references available in the named editions, not the
        final printed page number. Several text segments on one page count as one page. Front
        matter, indexes and unnumbered pages may not be included in the source text; other printings
        may differ.
      </p>
      {subjects.map((subject) => (
        <section key={subject} className="mt-10">
          <h2 className="text-2xl font-semibold text-primary">{subject}</h2>
          <div className="gold-rule mt-2 w-full" />
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {books
              .filter((b) => b.subject === subject)
              .map((b) => (
                <Link
                  key={b.id}
                  to="/library/$bookId"
                  params={{ bookId: b.id }}
                  className="flex flex-col rounded-xl border border-border bg-card p-5 shadow-soft transition-colors hover:border-gold"
                >
                  <p
                    dir="rtl"
                    lang="ar"
                    className="text-2xl leading-relaxed [font-family:var(--font-arabic)]"
                  >
                    {b.titleAr}
                  </p>
                  <h3 className="mt-1 text-xl font-semibold">{b.titleEn}</h3>
                  <p className="mt-1 flex-1 text-sm text-muted-foreground">{b.description}</p>
                  <p className="mt-3 text-xs font-medium text-muted-foreground">
                    {b.volumeCount} {b.volumeCount === 1 ? "volume" : "volumes"} ·{" "}
                    {b.pageCount.toLocaleString("en")} digitized pages
                  </p>
                </Link>
              ))}
          </div>
        </section>
      ))}
    </div>
  );
}
