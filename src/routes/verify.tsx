import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { queryOptions, useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { CopyButton, MarkedText, OpenPageLink, RefLine } from "@/components/passage-bits";
import { Button } from "@/components/ui/button";
import { saveHistory } from "@/lib/history";
import { checkQuotation, listBooks } from "@/lib/library.functions";
import { formatReference } from "@/lib/research-types";

const booksQuery = queryOptions({ queryKey: ["books"], queryFn: () => listBooks() });

export const Route = createFileRoute("/verify")({
  loader: ({ context }) => context.queryClient.ensureQueryData(booksQuery),
  head: () => ({
    meta: [
      { title: "Reference Verification — Is This Quotation Really From Ibn Taymiyyah?" },
      {
        name: "description",
        content:
          "Paste an Arabic quotation or a book, volume and page reference to check whether it appears in Ibn Taymiyyah's writings.",
      },
      { property: "og:title", content: "Verify a Quotation Attributed to Ibn Taymiyyah" },
      { property: "og:description", content: "Check a quotation or reference against his books." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: VerifyPage,
  errorComponent: () => <p className="p-8 text-center">This page could not be loaded. Please refresh.</p>,
  notFoundComponent: () => <p className="p-8 text-center">Page not found.</p>,
});

const VERDICT = {
  verbatim: { title: "Found word for word", tone: "ok", text: "This wording appears in the stored text of his books at the places below." },
  variant: { title: "Found, with spelling differences only", tone: "ok", text: "The same words appear in the same order; only spelling details such as the definite article or letter forms differ." },
  close: { title: "Very close wording found", tone: "warn", text: "Most of these words appear in this order, but the wording is not identical. Compare carefully before citing." },
  partial: { title: "Only partly matched", tone: "warn", text: "Some of this wording appears on the pages below, but a large part does not. It may be a paraphrase, or combined from several places." },
  not_found: { title: "Not found in the stored books", tone: "bad", text: "No page in this library contains this wording. It may be a paraphrase, a translation back into Arabic, from a work not included here, or wrongly attributed." },
} as const;

function VerifyPage() {
  const { data: books } = useSuspenseQuery(booksQuery);
  const { user } = useAuth();
  const navigate = useNavigate();
  const check = useServerFn(checkQuotation);
  const [quote, setQuote] = useState("");
  const [book, setBook] = useState(books[0]?.id ?? "");
  const [vol, setVol] = useState("");
  const [pg, setPg] = useState("");
  const mutation = useMutation({ mutationFn: (q: string) => check({ data: { quote: q } }) });
  const result = mutation.data;
  const verdict = result && !result.error ? VERDICT[result.status] : null;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-4xl font-semibold">Reference Verification</h1>
      <p className="mt-2 text-muted-foreground">
        Check whether a quotation or a reference attributed to Ibn Taymiyyah is really in his books.
        This check compares text directly; no AI is involved.
      </p>

      <section className="mt-6 rounded-xl border border-border bg-card p-4">
        <h2 className="text-2xl font-semibold">Check a quotation</h2>
        <form
          className="mt-3 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (quote.trim().length < 8) return;
            void saveHistory(user?.id, "verify", quote);
            mutation.mutate(quote.trim());
          }}
        >
          <label htmlFor="verify-quote" className="block text-sm font-medium">
            Arabic quotation
          </label>
          <textarea
            id="verify-quote"
            dir="rtl"
            lang="ar"
            rows={4}
            value={quote}
            onChange={(e) => setQuote(e.target.value)}
            placeholder="الصق النص العربي هنا"
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-xl leading-loose [font-family:var(--font-arabic)]"
          />
          <Button type="submit" disabled={mutation.isPending || quote.trim().length < 8}>
            {mutation.isPending ? <Loader2 className="animate-spin" /> : <ShieldCheck />}
            Check quotation
          </Button>
        </form>

        <div aria-live="polite">
          {(mutation.isError || result?.error) && (
            <p role="alert" className="mt-4 rounded-lg border border-destructive/40 p-3 text-sm">
              {result?.error ?? "The check could not be completed. Please try again."}
            </p>
          )}
          {verdict && result && (
            <div className="mt-5">
              <div
                className={`rounded-lg border p-4 ${
                  verdict.tone === "ok"
                    ? "border-primary bg-primary/10"
                    : verdict.tone === "warn"
                      ? "border-gold bg-gold-soft/50"
                      : "border-destructive/50 bg-destructive/10"
                }`}
              >
                <p className="text-xl font-semibold [font-family:var(--font-display)]">{verdict.title}</p>
                <p className="mt-1 text-sm">{verdict.text}</p>
              </div>
              <ul className="mt-4 space-y-4">
                {result.matches.map((m) => (
                  <li key={m.ref.id} className="rounded-xl border border-border p-4">
                    <p className="text-sm">
                      <RefLine passage={m.ref} />
                      {m.status !== "verbatim" && m.status !== "variant" && (
                        <span className="text-muted-foreground">
                          {" "}
                          · {Math.round(m.coverage * 100)}% of the words found in order
                        </span>
                      )}
                    </p>
                    <p className="arabic-text mt-2 whitespace-pre-line">
                      {m.matchedText ?? <MarkedText text={m.snippet.text} marks={m.snippet.marks} />}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <CopyButton text={formatReference(m.ref)} label="Copy reference" />
                      <OpenPageLink passage={m.ref} />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      <section className="mt-6 rounded-xl border border-border bg-card p-4">
        <h2 className="text-2xl font-semibold">Check a reference</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Open the cited page and read what is actually printed there.
        </p>
        <form
          className="mt-3 flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            const v = Number(vol);
            const p = Number(pg);
            if (!book || !vol || !pg || !Number.isInteger(v) || !Number.isInteger(p)) return;
            void saveHistory(user?.id, "verify", `${book} ${v}/${p}`);
            void navigate({ to: "/library/$bookId", params: { bookId: book }, search: { v, p } });
          }}
        >
          <label className="min-w-0 flex-1 basis-56 text-sm">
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
            <span className="block font-medium">Volume</span>
            <input
              inputMode="numeric"
              value={vol}
              onChange={(e) => setVol(e.target.value)}
              className="mt-1 w-20 rounded-md border border-input bg-background px-2 py-2"
            />
          </label>
          <label className="text-sm">
            <span className="block font-medium">Page</span>
            <input
              inputMode="numeric"
              value={pg}
              onChange={(e) => setPg(e.target.value)}
              className="mt-1 w-24 rounded-md border border-input bg-background px-2 py-2"
            />
          </label>
          <Button type="submit" variant="outline">
            Open cited page
          </Button>
        </form>
      </section>
    </div>
  );
}
