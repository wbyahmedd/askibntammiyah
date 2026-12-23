import { ChevronDown, Download, ShieldAlert, ShieldCheck } from "lucide-react";
import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { CopyButton, OpenPageLink, ReferenceTable, RefLine } from "@/components/passage-bits";
import { findSpan } from "@/lib/arabic";
import {
  UNVERIFIED_NOTICE,
  formatReference,
  type Quotation,
  type ResearchAnswer,
} from "@/lib/research-types";

const STATUS_LABEL = {
  direct: "Direct statement found",
  inferred: "Inference from his writings",
  not_found: "No direct passage found",
} as const;

function Heading({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="mb-2 text-sm font-semibold uppercase tracking-[0.14em] text-gold [font-family:var(--font-sans)]">
      {children}
    </h3>
  );
}

function FullPage({ q }: { q: Quotation }) {
  const span = findSpan(q.pageText, q.arabic);
  return (
    <p className="arabic-text whitespace-pre-line rounded-md bg-muted p-4">
      {span ? (
        <>
          {q.pageText.slice(0, span.start)}
          <mark>{q.pageText.slice(span.start, span.end)}</mark>
          {q.pageText.slice(span.end)}
        </>
      ) : (
        q.pageText
      )}
    </p>
  );
}

export function AnswerCard({ answer }: { answer: ResearchAnswer }) {
  const ref = useRef<HTMLElement>(null);
  const verified = answer.quotations.length > 0;

  function downloadPdf() {
    const el = ref.current;
    if (!el) return;
    el.dataset["printTarget"] = "true";
    document.documentElement.classList.add("printing-answer");
    const done = () => {
      document.documentElement.classList.remove("printing-answer");
      delete el.dataset["printTarget"];
      window.removeEventListener("afterprint", done);
    };
    window.addEventListener("afterprint", done);
    window.print();
  }

  if (answer.mode === "library")
    return (
      <article className="space-y-5 rounded-xl border border-border bg-card p-5 shadow-soft sm:p-7">
        <h2 className="text-2xl font-semibold">Library search results</h2>
        <p className="text-sm font-medium text-primary">No AI credits used</p>
        <p dir="auto">{answer.question}</p>
        <p>{answer.answer}</p>
        {(answer.sourceMatches ?? []).map((match) => (
          <section key={match.ref.id} className="space-y-3 border-t border-border pt-4">
            <ReferenceTable passage={match.ref} />
            {match.arabic && (
              <div>
                <p className="mb-2 text-xs text-muted-foreground">
                  Source-page excerpt — may report another person's words; read the full context.
                </p>
                <p dir="rtl" className="arabic-text bg-parchment p-4">
                  {match.arabic}
                </p>
              </div>
            )}
            <OpenPageLink passage={match.ref} />
          </section>
        ))}
        <p className="text-xs text-muted-foreground">{answer.caveats}</p>
      </article>
    );

  return (
    <article
      ref={ref}
      className="space-y-6 rounded-xl border border-border bg-card p-5 shadow-soft sm:p-7"
    >
      <section>
        <Heading>Question</Heading>
        <p dir="auto" className="text-lg font-medium">
          {answer.question}
        </p>
      </section>

      <section>
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <Heading>Answer</Heading>
          <span
            className={`mb-2 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              answer.status === "direct"
                ? "bg-primary text-primary-foreground"
                : "bg-gold-soft text-foreground"
            }`}
          >
            {answer.status === "direct" ? (
              <ShieldCheck className="size-3.5" />
            ) : (
              <ShieldAlert className="size-3.5" />
            )}
            {STATUS_LABEL[answer.status]}
          </span>
        </div>
        <p dir="auto" className="whitespace-pre-line leading-relaxed">
          {answer.answer}
        </p>
      </section>

      {!verified && (
        <p
          role="note"
          className="rounded-md border border-gold bg-gold-soft/50 p-3 text-sm font-medium"
        >
          {UNVERIFIED_NOTICE}
        </p>
      )}
      {answer.rejectedQuotes > 0 && (
        <p role="note" className="text-sm text-muted-foreground">
          {answer.rejectedQuotes} proposed quotation{answer.rejectedQuotes > 1 ? "s" : ""} did not
          match the page text word for word and {answer.rejectedQuotes > 1 ? "were" : "was"}{" "}
          removed.
        </p>
      )}

      {answer.quotations.map((q, i) => (
        <section key={`${q.ref.id}-${i}`} className="space-y-4 border-t border-border pt-5">
          <div>
            <Heading>
              Original Arabic Text{answer.quotations.length > 1 ? ` (${i + 1})` : ""}
            </Heading>
            <blockquote className="arabic-text border-r-4 border-gold bg-parchment px-4 py-3">
              {q.arabic}
            </blockquote>
            <p className="mt-1 text-xs text-muted-foreground">
              Shown exactly as stored in the digitized edition of this page.
            </p>
          </div>
          <div>
            <Heading>Translation</Heading>
            <p dir="auto" className="whitespace-pre-line leading-relaxed italic">
              {q.translation}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Translation by the AI assistant, not a published translation.
            </p>
          </div>
          <div>
            <Heading>Reference</Heading>
            <ReferenceTable passage={q.ref} />
          </div>
          <div className="no-print flex flex-wrap gap-2">
            <CopyButton text={q.arabic} label="Copy quotation" />
            <CopyButton text={formatReference(q.ref)} label="Copy reference" />
            <OpenPageLink passage={q.ref} />
          </div>
          <Collapsible className="no-print">
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="sm" className="group">
                <ChevronDown className="transition-transform group-data-[state=open]:rotate-180" />
                Expand original Arabic text (full page)
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="mt-2">
              <FullPage q={q} />
            </CollapsibleContent>
          </Collapsible>
        </section>
      ))}

      {answer.status === "not_found" && (answer.sourceMatches?.length ?? 0) > 0 && (
        <section className="space-y-4 border-t border-border pt-5">
          <Heading>Related passages — not direct evidence</Heading>
          <p className="text-sm text-muted-foreground">
            These pages discuss related subject matter. They do not establish the claim in your
            question and may report another person's words. Read the full context.
          </p>
          {answer.sourceMatches?.map((match) => (
            <div key={match.ref.id} className="space-y-3 rounded-md border border-border p-4">
              <ReferenceTable passage={match.ref} />
              <p className="text-xs text-muted-foreground">
                Related source-page excerpt, not a verified supporting quotation
              </p>
              <p dir="rtl" lang="ar" className="arabic-text whitespace-pre-line bg-parchment p-4">
                {match.arabic}
              </p>
              <OpenPageLink passage={match.ref} />
            </div>
          ))}
        </section>
      )}

      {answer.explanation && (
        <section className="border-t border-border pt-5">
          <Heading>Explanation</Heading>
          <p className="mb-1 text-xs text-muted-foreground">
            The assistant's explanation, not Ibn Taymiyyah's own words.
          </p>
          <p dir="auto" className="whitespace-pre-line leading-relaxed">
            {answer.explanation}
          </p>
        </section>
      )}

      {answer.caveats && (
        <section>
          <Heading>Limits of the evidence</Heading>
          <p dir="auto" className="whitespace-pre-line text-sm leading-relaxed">
            {answer.caveats}
          </p>
        </section>
      )}

      {answer.additional.length > 0 && (
        <section className="border-t border-border pt-5">
          <Heading>Additional References</Heading>
          <ul className="space-y-1 text-sm">
            {answer.additional.map((p) => (
              <li key={p.id}>
                <RefLine passage={p} />
                {p.section ? (
                  <span dir="auto" className="text-muted-foreground">
                    {" "}
                    — {p.section}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="no-print flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        {answer.searched.length > 0 ? (
          <p className="min-w-0 text-xs text-muted-foreground">
            Searched the texts for:{" "}
            <span dir="rtl" className="[font-family:var(--font-arabic)] text-sm">
              {answer.searched.join(" · ")}
            </span>
          </p>
        ) : (
          <span />
        )}
        <Button variant="outline" size="sm" onClick={downloadPdf}>
          <Download />
          Download as PDF
        </Button>
      </div>
    </article>
  );
}
