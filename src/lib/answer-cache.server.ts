import type { Json } from "@/integrations/supabase/types";
import { normalizeAr } from "./arabic";
import type { AnswerLanguage, ResearchAnswer } from "./research-types";

/** Same question in the same language, ignoring case, punctuation and spacing. */
export async function cacheKey(question: string, language: AnswerLanguage): Promise<string> {
  const folded = normalizeAr(question).trim()
    ? `${normalizeAr(question).trim()}|${question
        .toLowerCase()
        .replace(/[^a-z0-9\u0600-\u06ff]+/g, " ")
        .trim()}`
    : question
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim();
  // New answer style must not reuse older, brief answers; repeats still share a key.
  const bytes = new TextEncoder().encode(`detailed-v1|${language}|${folded}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function readCachedAnswer(key: string): Promise<ResearchAnswer | null> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("answer_cache")
      .select("answer, hits")
      .eq("key", key)
      .maybeSingle();
    if (!data) return null;
    void supabaseAdmin
      .from("answer_cache")
      .update({ hits: data.hits + 1 })
      .eq("key", key)
      .then();
    return data.answer as unknown as ResearchAnswer;
  } catch (e) {
    console.error("answer cache read failed", e);
    return null;
  }
}

/** Only answers that carry at least one checked quotation are kept for reuse. */
export async function storeAnswer(
  key: string,
  question: string,
  answer: ResearchAnswer,
): Promise<void> {
  if (answer.quotations.length === 0) return;
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("answer_cache").upsert({
      key,
      question: question.slice(0, 1500),
      language: answer.language,
      answer: answer as unknown as NonNullable<Json>,
    });
  } catch (e) {
    console.error("answer cache write failed", e);
  }
}
