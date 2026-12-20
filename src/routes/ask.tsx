import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Plus, Send, Square } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { AnswerCard } from "@/components/answer-card";
import { useAuth } from "@/components/auth-provider";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import type { AnswerLanguage, AskEvent, ResearchAnswer } from "@/lib/research-types";
import { SUGGESTED_QUESTIONS } from "@/lib/topics";

export const Route = createFileRoute("/ask")({
  staticData: { sitemap: true },
  validateSearch: (s: Record<string, unknown>): { q?: string; c?: string } => {
    const out: { q?: string; c?: string } = {};
    const q = s["q"];
    const c = s["c"];
    if (typeof q === "string" && q.trim()) out.q = q.slice(0, 1500);
    if (typeof c === "string" && /^[0-9a-f-]{36}$/.test(c)) out.c = c;
    return out;
  },
  head: () => ({
    meta: [
      { title: "Ask Ibn Taymiyyah AI — Source-Based Answers" },
      {
        name: "description",
        content:
          "Ask an Islamic question and receive an answer drawn from Ibn Taymiyyah's books with the exact Arabic quotation, translation and reference.",
      },
      { property: "og:title", content: "Ask Ibn Taymiyyah AI" },
      {
        property: "og:description",
        content: "Source-based answers with exact Arabic quotations and page references.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AskPage,
});

type Turn = {
  id: string;
  question: string;
  answer?: ResearchAnswer;
  error?: string;
  stage?: string;
  detail?: string;
};

const STAGE_TEXT: Record<string, string> = {
  planning: "Working out what to search for…",
  searching: "Searching the books…",
  reading: "Reading the pages that were found…",
  verifying: "Checking each quotation against its page…",
};

const LANGUAGES: { value: AnswerLanguage; label: string }[] = [
  { value: "en", label: "English" },
  { value: "ur", label: "اردو" },
  { value: "ar", label: "العربية" },
];

function AskPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { user, ready } = useAuth();
  const queryClient = useQueryClient();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [language, setLanguage] = useState<AnswerLanguage>("en");
  const [mode, setMode] = useState<"library" | "ai">("library");
  const [busy, setBusy] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const conversationRef = useRef<string | null>(null);
  const startedRef = useRef<string | null>(null);
  const loadedRef = useRef<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const conversations = useQuery({
    queryKey: ["conversations", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("conversations")
        .select("id, title, updated_at")
        .order("updated_at", { ascending: false })
        .limit(40);
      if (error) throw new Error(error.message);
      return data;
    },
  });

  const patch = useCallback((id: string, change: Partial<Turn>) => {
    setTurns((prev) => prev.map((t) => (t.id === id ? { ...t, ...change } : t)));
  }, []);

  const persist = useCallback(
    async (question: string, answer: ResearchAnswer, lang: AnswerLanguage) => {
      if (!user) return;
      let id = conversationRef.current;
      if (!id) {
        const { data, error } = await supabase
          .from("conversations")
          .insert({ user_id: user.id, title: question.slice(0, 140), language: lang })
          .select("id")
          .single();
        if (error || !data) {
          console.error("could not save conversation", error?.message);
          return;
        }
        id = data.id;
        conversationRef.current = id;
      } else {
        await supabase
          .from("conversations")
          .update({ updated_at: new Date().toISOString() })
          .eq("id", id);
      }
      const now = Date.now();
      const { error } = await supabase.from("messages").insert([
        {
          conversation_id: id,
          user_id: user.id,
          role: "user",
          content: question,
          created_at: new Date(now).toISOString(),
        },
        {
          conversation_id: id,
          user_id: user.id,
          role: "assistant",
          content: answer.answer,
          answer: answer as unknown as Json,
          created_at: new Date(now + 1).toISOString(),
        },
      ]);
      if (error) console.error("could not save messages", error.message);
      void queryClient.invalidateQueries({ queryKey: ["conversations", user.id] });
      void queryClient.invalidateQueries({ queryKey: ["recent-conversations", user.id] });
    },
    [user, queryClient],
  );

  const ask = useCallback(
    async (question: string, prior: Turn[]) => {
      const text = question.trim();
      if (text.length < 3 || busy) return;
      const id = crypto.randomUUID();
      setTurns([...prior, { id, question: text, stage: "planning" }]);
      setInput("");
      setBusy(true);
      const controller = new AbortController();
      abortRef.current = controller;
      const history = prior
        .filter((t) => t.answer)
        .slice(-3)
        .map((t) => ({ question: t.question, answer: t.answer?.answer ?? "" }));
      try {
        const res = await fetch("/api/ask", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ question: text, language, history, mode }),
          signal: controller.signal,
        });
        if (!res.ok || !res.body) throw new Error("request failed");
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let finished = false;
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let nl: number;
          while ((nl = buffer.indexOf("\n")) >= 0) {
            const line = buffer.slice(0, nl).trim();
            buffer = buffer.slice(nl + 1);
            if (!line) continue;
            const ev = JSON.parse(line) as AskEvent;
            if (ev.type === "status") {
              const change: Partial<Turn> = { stage: ev.stage };
              if (ev.detail) change.detail = ev.detail;
              patch(id, change);
            } else if (ev.type === "result") {
              finished = true;
              setTurns((prev) =>
                prev.map((t) => (t.id === id ? { id, question: text, answer: ev.answer } : t)),
              );
              void persist(text, ev.answer, language);
            } else {
              finished = true;
              setTurns((prev) =>
                prev.map((t) => (t.id === id ? { id, question: text, error: ev.message } : t)),
              );
            }
          }
        }
        if (!finished) throw new Error("ended early");
      } catch (e) {
        const stopped = e instanceof DOMException && e.name === "AbortError";
        setTurns((prev) =>
          prev.map((t) =>
            t.id === id
              ? {
                  id,
                  question: text,
                  error: stopped
                    ? "Stopped."
                    : "The answer could not be completed. Please try again.",
                }
              : t,
          ),
        );
        if (!stopped) setInput(text);
      } finally {
        setBusy(false);
        abortRef.current = null;
      }
    },
    [busy, language, mode, patch, persist],
  );

  // A question passed in the address starts once.
  useEffect(() => {
    if (!ready || !search.q || startedRef.current === search.q) return;
    startedRef.current = search.q;
    conversationRef.current = null;
    void ask(search.q, []);
  }, [ready, search.q, ask]);

  // A saved conversation opened from history.
  useEffect(() => {
    const c = search.c;
    if (!user || !c || loadedRef.current === c) return;
    loadedRef.current = c;
    void (async () => {
      const { data, error } = await supabase
        .from("messages")
        .select("id, role, content, answer, created_at")
        .eq("conversation_id", c)
        .order("created_at");
      if (error || !data) return;
      const loaded: Turn[] = [];
      for (const m of data) {
        if (m.role === "user") loaded.push({ id: m.id, question: m.content });
        else {
          const last = loaded[loaded.length - 1];
          if (last && m.answer) last.answer = m.answer as unknown as ResearchAnswer;
        }
      }
      conversationRef.current = c;
      setTurns(loaded);
    })();
  }, [user, search.c]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns.length]);

  function newConversation() {
    abortRef.current?.abort();
    conversationRef.current = null;
    loadedRef.current = null;
    startedRef.current = null;
    setTurns([]);
    void navigate({ to: ".", search: {} });
  }

  return (
    <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
      <aside className="no-print hidden lg:block">
        <Button variant="outline" className="w-full" onClick={newConversation}>
          <Plus />
          New conversation
        </Button>
        <h2 className="mt-6 text-xl font-semibold">Conversation history</h2>
        {!user ? (
          <p className="mt-2 text-sm text-muted-foreground">
            <Link to="/auth" className="font-medium text-primary underline underline-offset-4">
              Sign in
            </Link>{" "}
            to save your conversations.
          </p>
        ) : conversations.data && conversations.data.length > 0 ? (
          <ul className="mt-2 space-y-1">
            {conversations.data.map((c) => (
              <li key={c.id}>
                <Link
                  to="/ask"
                  search={{ c: c.id }}
                  dir="auto"
                  className={`block truncate rounded-md px-2 py-1.5 text-sm hover:bg-accent ${
                    conversationRef.current === c.id ? "bg-accent font-medium" : ""
                  }`}
                >
                  {c.title}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">No saved conversations yet.</p>
        )}
      </aside>

      <div className="min-w-0">
        <div className="no-print flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-4xl font-semibold">Ask Ibn Taymiyyah AI</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Library search uses no AI credits. Optional Google AI answers use the owner's Google
              quota, not Lovable AI credits.
            </p>
          </div>
          <Button variant="outline" size="sm" className="lg:hidden" onClick={newConversation}>
            <Plus />
            New
          </Button>
        </div>

        <div className="no-print mt-4 rounded-lg border border-border bg-card p-3">
          <label htmlFor="research-mode" className="mr-3 text-sm font-medium">
            Research mode
          </label>
          <select
            id="research-mode"
            value={mode}
            disabled={busy}
            onChange={(e) => setMode(e.target.value as "library" | "ai")}
            className="rounded-md border border-input bg-background px-2 py-1 text-sm"
          >
            <option value="library">Library search — no AI credits</option>
            <option value="ai">Google AI answer — no Lovable AI credits</option>
          </select>
          <p className="mt-2 text-xs text-muted-foreground">
            {mode === "library"
              ? "Find source pages using Arabic terms or supported topics. No new AI answer or translation is generated. Hosting still uses Cloud credits."
              : "Google reads retrieved book pages to write an answer and checkable quotations. Google free-tier limits apply; if the quota runs out, library search is used instead. Hosting still uses Cloud credits."}
          </p>
        </div>

        <div className="mt-6 space-y-6">
          {turns.length === 0 && (
            <div className="no-print rounded-xl border border-dashed border-border p-5">
              <p className="font-medium">Try one of these:</p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {SUGGESTED_QUESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    dir="auto"
                    onClick={() => void ask(s, [])}
                    className="rounded-lg border border-border bg-card px-3 py-2 text-start text-sm hover:border-gold hover:bg-accent"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {turns.map((t) => (
            <div key={t.id} className="space-y-3">
              <div className="no-print flex justify-end">
                <p
                  dir="auto"
                  className="max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-4 py-2.5 text-primary-foreground"
                >
                  {t.question}
                </p>
              </div>
              {t.answer ? (
                <AnswerCard answer={t.answer} />
              ) : t.error ? (
                <p
                  role="alert"
                  className="rounded-lg border border-destructive/40 bg-card p-4 text-sm"
                >
                  {t.error}
                </p>
              ) : (
                <div role="status" className="rounded-xl border border-border bg-card p-5">
                  <p className="flex items-center gap-2 font-medium">
                    <Loader2 className="size-4 animate-spin text-gold" />
                    {STAGE_TEXT[t.stage ?? "planning"]}
                  </p>
                  {t.detail && t.stage === "searching" && (
                    <p
                      dir="rtl"
                      className="mt-2 text-sm text-muted-foreground [font-family:var(--font-arabic)]"
                    >
                      {t.detail}
                    </p>
                  )}
                  <p className="mt-2 text-xs text-muted-foreground">
                    This usually takes under a minute.
                  </p>
                </div>
              )}
            </div>
          ))}
          <div ref={endRef} />
        </div>

        <form
          className="no-print sticky bottom-3 mt-6 rounded-xl border border-border bg-card p-2 shadow-soft"
          onSubmit={(e) => {
            e.preventDefault();
            void ask(input, turns);
          }}
        >
          <label htmlFor="ask-input" className="sr-only">
            Your question
          </label>
          <textarea
            id="ask-input"
            dir="auto"
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void ask(input, turns);
              }
            }}
            placeholder="Ask in English, Urdu or Arabic…"
            className="w-full resize-none rounded-md bg-transparent px-3 py-2 text-base outline-hidden placeholder:text-muted-foreground"
          />
          <div className="flex items-center justify-between gap-2 px-1 pb-1">
            <div className="flex items-center gap-2">
              <label htmlFor="answer-language" className="text-xs text-muted-foreground">
                Answer in
              </label>
              <select
                id="answer-language"
                value={language}
                onChange={(e) => setLanguage(e.target.value as AnswerLanguage)}
                className="rounded-md border border-input bg-background px-2 py-1 text-sm"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.value} value={l.value}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>
            {busy ? (
              <Button type="button" variant="outline" onClick={() => abortRef.current?.abort()}>
                <Square />
                Stop
              </Button>
            ) : (
              <Button type="submit" disabled={input.trim().length < 3}>
                <Send />
                Ask
              </Button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
