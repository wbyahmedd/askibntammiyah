import { supabase } from "@/integrations/supabase/client";

export type HistoryKind = "search" | "verify" | "compare" | "topic";

/** Saves a search to the signed-in visitor's research history; does nothing when signed out. */
export async function saveHistory(userId: string | undefined, kind: HistoryKind, query: string) {
  if (!userId || !query.trim()) return;
  const { error } = await supabase
    .from("research_history")
    .insert({ user_id: userId, kind, query: query.trim().slice(0, 600) });
  if (error) console.error("could not save history", error.message);
}
