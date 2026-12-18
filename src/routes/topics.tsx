import { createFileRoute, Link } from "@tanstack/react-router";
import { MessageSquareQuote, Search } from "lucide-react";
import { TOPICS } from "@/lib/topics";

export const Route = createFileRoute("/topics")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "Topic Explorer — Ibn Taymiyyah on Aqeedah, Tawheed, Fiqh and More" },
      {
        name: "description",
        content:
          "Explore Ibn Taymiyyah's writings by subject: Aqeedah, Tawheed, Fiqh, Hadith, Tafsir, Bid'ah, Sufism and Philosophy.",
      },
      { property: "og:title", content: "Topic Explorer — Ibn Taymiyyah" },
      { property: "og:description", content: "Explore his writings by subject." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TopicsPage,
});

function TopicsPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-4xl font-semibold">Topic Explorer</h1>
      <p className="mt-2 max-w-3xl text-muted-foreground">
        Choose a subject, then either ask the research assistant or go straight to the pages where
        the Arabic term appears.
      </p>
      <div className="mt-8 grid gap-6 md:grid-cols-2">
        {TOPICS.map((t) => (
          <section
            key={t.slug}
            id={t.slug}
            className="scroll-mt-20 rounded-xl border border-border bg-card p-5 shadow-soft"
          >
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3">
              <h2 className="truncate text-3xl font-semibold">{t.name}</h2>
              <p dir="rtl" lang="ar" className="text-2xl text-gold [font-family:var(--font-arabic)]">
                {t.nameAr}
              </p>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{t.blurb}</p>
            <ul className="mt-4 divide-y divide-border">
              {t.items.map((item) => (
                <li key={item.label} className="py-3">
                  <p className="font-medium">{item.label}</p>
                  <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                    <Link
                      to="/ask"
                      search={{ q: item.question }}
                      className="inline-flex items-center gap-1 text-primary underline-offset-4 hover:underline"
                    >
                      <MessageSquareQuote className="size-4" />
                      Ask the assistant
                    </Link>
                    <Link
                      to="/search"
                      search={{ q: item.arabic, mode: "all" }}
                      className="inline-flex items-center gap-1 text-primary underline-offset-4 hover:underline"
                    >
                      <Search className="size-4" />
                      <span>
                        Find “
                        <span dir="rtl" className="[font-family:var(--font-arabic)]">
                          {item.arabic}
                        </span>
                        ”
                      </span>
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
