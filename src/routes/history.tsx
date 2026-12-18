import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/history")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Research History — Ibn Taymiyyah" },
      { name: "description", content: "Return to your saved conversations, searches and quotation checks." },
      { property: "og:title", content: "Research History — Ibn Taymiyyah" },
      { property: "og:description", content: "Your saved conversations and searches." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HistoryPage,
});

const KIND: Record<string, string> = {
  search: "Quotation search",
  verify: "Verification",
  compare: "Comparison",
  topic: "Topic",
};

function HistoryPage() {
  const { user, ready } = useAuth();
  const queryClient = useQueryClient();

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
  const searches = useQuery({
    queryKey: ["research-history", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("research_history")
        .select("id, kind, query, created_at")
        .order("created_at", { ascending: false })
        .limit(60);
      if (error) throw new Error(error.message);
      return data;
    },
  });

  const removeConversation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("conversations").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["conversations", user?.id] });
      void queryClient.invalidateQueries({ queryKey: ["recent-conversations", user?.id] });
    },
  });
  const removeSearch = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("research_history").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["research-history", user?.id] }),
  });

  if (!ready) return <p className="p-10 text-center text-muted-foreground">Loading…</p>;

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="text-4xl font-semibold">Research History</h1>
        <p className="mt-3 text-muted-foreground">
          Sign in to save your conversations and searches and return to them from any device.
        </p>
        <Button asChild className="mt-6">
          <Link to="/auth">Sign in</Link>
        </Button>
      </div>
    );
  }

  const fmt = (d: string) => new Date(d).toLocaleDateString("en", { dateStyle: "medium" });

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-4xl font-semibold">Research History</h1>

      <section className="mt-8">
        <h2 className="text-2xl font-semibold">Conversations</h2>
        {conversations.isPending ? (
          <p className="mt-3 text-sm text-muted-foreground">Loading…</p>
        ) : conversations.isError ? (
          <p role="alert" className="mt-3 text-sm text-destructive">Your conversations could not be loaded.</p>
        ) : conversations.data.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">
            Nothing yet.{" "}
            <Link to="/ask" className="text-primary underline">
              Ask your first question
            </Link>
            .
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-border rounded-xl border border-border bg-card">
            {conversations.data.map((c) => (
              <li key={c.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 p-3">
                <Link to="/ask" search={{ c: c.id }} className="min-w-0 hover:text-primary">
                  <span dir="auto" className="block truncate font-medium">
                    {c.title}
                  </span>
                  <span className="text-xs text-muted-foreground">{fmt(c.updated_at)}</span>
                </Link>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Delete conversation: ${c.title}`}
                  onClick={() => removeConversation.mutate(c.id)}
                >
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-10">
        <h2 className="text-2xl font-semibold">Searches and checks</h2>
        {searches.isPending ? (
          <p className="mt-3 text-sm text-muted-foreground">Loading…</p>
        ) : searches.isError ? (
          <p role="alert" className="mt-3 text-sm text-destructive">Your searches could not be loaded.</p>
        ) : searches.data.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No saved searches yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-border rounded-xl border border-border bg-card">
            {searches.data.map((s) => (
              <li key={s.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 p-3">
                {s.kind === "search" ? (
                  <Link to="/search" search={{ q: s.query }} className="min-w-0 hover:text-primary">
                    <span dir="auto" className="block truncate font-medium">
                      {s.query}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {KIND[s.kind] ?? s.kind} · {fmt(s.created_at)}
                    </span>
                  </Link>
                ) : (
                  <div className="min-w-0">
                    <span dir="auto" className="block truncate font-medium">
                      {s.query}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {KIND[s.kind] ?? s.kind} · {fmt(s.created_at)}
                    </span>
                  </div>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Delete saved search: ${s.query}`}
                  onClick={() => removeSearch.mutate(s.id)}
                >
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
