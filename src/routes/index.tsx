import { createFileRoute, getRouteApi, Link, useNavigate } from "@tanstack/react-router";
import { queryOptions, useQuery } from "@tanstack/react-query";
import {
  BookOpen,
  GitCompare,
  History,
  Library,
  MessageSquareQuote,
  Quote,
  ScrollText,
  Search,
  ShieldCheck,
} from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { listBooks } from "@/lib/library.functions";
import { assetUrl } from "@/lib/site-settings";
import { SUGGESTED_QUESTIONS, TOPICS } from "@/lib/topics";

const rootApi = getRouteApi("__root__");

const booksQuery = queryOptions({ queryKey: ["books"], queryFn: () => listBooks() });

export const Route = createFileRoute("/")({
  staticData: { sitemap: true },
  loader: async ({ context, parentMatchPromise }) => {
    const [books, parent] = await Promise.all([
      context.queryClient.ensureQueryData(booksQuery),
      parentMatchPromise,
    ]);
    return { books, heroBackground: parent.loaderData?.heroBackground ?? null };
  },
  head: ({ loaderData }) => ({
    links: loaderData?.heroBackground
      ? [
          {
            rel: "preload",
            as: "image",
            href: assetUrl(loaderData.heroBackground),
            fetchPriority: "high",
          },
        ]
      : [],
    meta: [
      { title: "Ibn Taymiyyah | ابن تيمية — Research His Writings With Exact Sources" },
      {
        name: "description",
        content:
          "Ask a question and receive an answer grounded in Ibn Taymiyyah's own books, with the exact Arabic text, translation, volume and page.",
      },
      { property: "og:title", content: "Ibn Taymiyyah — Research His Writings With Exact Sources" },
      {
        property: "og:description",
        content:
          "Ask a question and get an answer from Ibn Taymiyyah's own books, with the exact Arabic text, book, volume and page.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
  errorComponent: () => (
    <p className="p-8 text-center">The library could not be loaded. Please refresh.</p>
  ),
  notFoundComponent: () => <p className="p-8 text-center">Page not found.</p>,
});

const SECTIONS = [
  {
    to: "/ask",
    icon: MessageSquareQuote,
    title: "Ask Ibn Taymiyyah AI",
    text: "Ask a question and receive a source-based answer with exact quotations.",
  },
  {
    to: "/library",
    icon: Library,
    title: "Digital Library",
    text: "Browse every available book, volume by volume and page by page.",
  },
  {
    to: "/search",
    icon: Quote,
    title: "Search Quotations",
    text: "Find exact Arabic statements and partial phrases across all books.",
  },
  {
    to: "/quotes",
    icon: ScrollText,
    title: "Verified Quotes",
    text: "Well-known statements, each shown in the wording of its page with book, volume and page.",
  },
  {
    to: "/topics",
    icon: BookOpen,
    title: "Topic Explorer",
    text: "Aqeedah, Tawheed, Fiqh, Hadith, Tafsir, Bid'ah, Sufism, Philosophy.",
  },
  {
    to: "/verify",
    icon: ShieldCheck,
    title: "Reference Verification",
    text: "Paste a quotation or reference and check whether it is in his books.",
  },
  {
    to: "/compare",
    icon: GitCompare,
    title: "Compare Texts",
    text: "Place passages from different books side by side.",
  },
  {
    to: "/history",
    icon: History,
    title: "Research History",
    text: "Return to your saved conversations and searches.",
  },
] as const;

function Index() {
  const { books, heroBackground } = Route.useLoaderData();
  const settings = rootApi.useLoaderData();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const pages = books.reduce((n, b) => n + b.pageCount, 0);
  // Over an uploaded page picture, sections sit on a light panel so their text stays readable.
  const panel = settings.pageBackground ? "rounded-xl bg-background/90 p-4 shadow-soft sm:p-6" : "";

  const recent = useQuery({
    queryKey: ["recent-conversations", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("conversations")
        .select("id, title, updated_at")
        .order("updated_at", { ascending: false })
        .limit(6);
      if (error) throw new Error(error.message);
      return data;
    },
  });

  return (
    <div>
      <section
        className={`relative isolate overflow-hidden border-b border-border bg-ink-deep text-primary-foreground ${
          heroBackground ? "" : "bg-pattern"
        }`}
      >
        {heroBackground && (
          <>
            <img
              src={assetUrl(heroBackground)}
              alt=""
              width={640}
              height={640}
              fetchPriority="high"
              className="absolute inset-0 -z-20 size-full object-cover"
            />
            <div className="absolute inset-0 -z-10 bg-ink-deep/70" aria-hidden="true" />
          </>
        )}
        <div className="relative mx-auto max-w-4xl px-4 py-16 text-center sm:py-24">
          <p
            dir="rtl"
            lang="ar"
            className="text-3xl text-gold [font-family:var(--font-arabic)] sm:text-4xl"
          >
            شيخ الإسلام ابن تيمية
          </p>
          <h1 className="mt-3">
            <span className="block text-5xl font-semibold tracking-[0.08em] sm:text-7xl">
              IBN TAYMIYYAH
            </span>
            <span className="mt-3 block text-xl font-medium text-primary-foreground/90 sm:text-2xl">
              Research His Writings With Exact Sources
            </span>
          </h1>
          <div className="gold-rule mx-auto mt-6 w-56" />
          <p className="mx-auto mt-6 max-w-2xl text-lg text-primary-foreground/85 sm:text-xl">
            Explore Islamic Knowledge Through the Writings of Ibn Taymiyyah.
          </p>
          <form
            className="mx-auto mt-8 flex max-w-2xl flex-col gap-2 rounded-xl bg-background p-2 shadow-soft sm:flex-row"
            onSubmit={(e) => {
              e.preventDefault();
              if (q.trim().length < 3) return;
              void navigate({ to: "/ask", search: { q: q.trim() } });
            }}
          >
            <label htmlFor="home-question" className="sr-only">
              Your question
            </label>
            <input
              id="home-question"
              dir="auto"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Ask a question about his writings…"
              className="min-w-0 flex-1 rounded-md bg-transparent px-3 py-3 text-base text-foreground outline-hidden placeholder:text-muted-foreground"
            />
            <Button type="submit" size="lg" className="h-12">
              <Search />
              Research
            </Button>
          </form>
          <p className="mt-4 text-sm text-primary-foreground/70">
            {books.length} books · {pages.toLocaleString("en")} printed pages searched before every
            answer
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-14 px-4 py-12">
        <section aria-labelledby="suggested" className={panel}>
          <h2 id="suggested" className="text-3xl font-semibold">
            Suggested questions
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {SUGGESTED_QUESTIONS.map((s) => (
              <Link
                key={s}
                to="/ask"
                search={{ q: s }}
                dir="auto"
                className="rounded-lg border border-border bg-card px-4 py-3 transition-colors hover:border-gold hover:bg-accent"
              >
                {s}
              </Link>
            ))}
          </div>
        </section>

        <section aria-labelledby="recent" className={panel}>
          <h2 id="recent" className="text-3xl font-semibold">
            Recently researched topics
          </h2>
          {user && recent.data && recent.data.length > 0 ? (
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {recent.data.map((c) => (
                <li key={c.id}>
                  <Link
                    to="/ask"
                    search={{ c: c.id }}
                    dir="auto"
                    className="block truncate rounded-lg border border-border bg-card px-4 py-3 hover:border-gold hover:bg-accent"
                  >
                    {c.title}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-4">
              <p className="text-muted-foreground">
                {user
                  ? "Your research will appear here after your first question."
                  : "Sign in to keep your own research here. Meanwhile, start from a subject:"}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {TOPICS.map((t) => (
                  <Link
                    key={t.slug}
                    to="/topics"
                    hash={t.slug}
                    className="rounded-full border border-border bg-card px-4 py-1.5 text-sm font-medium hover:border-gold"
                  >
                    {t.name}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </section>

        <section aria-labelledby="sections" className={panel}>
          <h2 id="sections" className="text-3xl font-semibold">
            Research tools
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {SECTIONS.map((s) => (
              <Link
                key={s.to}
                to={s.to}
                className="group rounded-xl border border-border bg-card p-5 shadow-soft transition-colors hover:border-gold"
              >
                <s.icon className="size-7 text-gold" />
                <h3 className="mt-3 text-2xl font-semibold group-hover:text-primary">{s.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{s.text}</p>
              </Link>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-gold/60 bg-parchment p-6">
          <h2 className="text-2xl font-semibold">How answers are sourced</h2>
          <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm leading-relaxed">
            <li>
              Your question is turned into Arabic search terms, and the stored book pages are
              searched.
            </li>
            <li>The assistant may answer only from the pages that were found.</li>
            <li>
              Every Arabic quotation is checked word for word against its page. Any quotation that
              does not match is removed, and the Arabic you see is taken from the stored page
              itself.
            </li>
            <li>Book, volume and page come from the library record, never from the assistant.</li>
          </ol>
        </section>
      </div>
    </div>
  );
}
