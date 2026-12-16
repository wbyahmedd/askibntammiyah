import { GatewayError, streamResponse } from "@lovable.dev/ai-gateway";
import { publicDb } from "./library.server";
import type { TranslationLanguage } from "./translation";

const MODEL = "openai/gpt-6-astra";
const MAX_CHARS = 14000;

const LANGUAGE_NAME: Record<TranslationLanguage, string> = {
  en: "English",
  ur: "Urdu (in Urdu script)",
  hi: "Hindi (in Devanagari script)",
};

const INSTRUCTIONS = `You translate one page of a classical Arabic book by Ibn Taymiyyah for readers who study his works.
Rules:
- Translate the whole page faithfully and completely, sentence by sentence. Do not summarise, omit, add, explain or comment.
- Keep the paragraph breaks of the page. The page may begin or end in the middle of a sentence; translate it as it stands.
- Keep Quranic verses and their surah references, and keep honorific phrases, translated in the usual way.
- A line of underscores separates the editor's footnotes from the text. Keep that line and the footnote numbers, and translate the footnotes too.
- Keep established Islamic terms recognisable (for example tawhid, sunnah, bid'ah), written in the target script.
- Output only the translation, with no heading and no notes of your own.`;

export type TranslationResult =
  | { ok: true; content: string; saved: boolean }
  | { ok: false; error: string };

/** A page is translated once: later readers get the saved copy at no AI cost. */
export async function translatePassage(
  passageId: number,
  language: TranslationLanguage,
): Promise<TranslationResult> {
  const db = publicDb();
  const cached = await db
    .from("passage_translations")
    .select("content")
    .eq("passage_id", passageId)
    .eq("language", language)
    .maybeSingle();
  if (cached.data) return { ok: true, content: cached.data.content, saved: true };

  const page = await db.from("passages").select("content").eq("id", passageId).maybeSingle();
  if (page.error || !page.data) return { ok: false, error: "That page was not found." };
  const source = page.data.content.trim();
  if (!source) return { ok: false, error: "This page has no text to translate." };

  let text = "";
  try {
    const stream = await streamResponse({
      model: MODEL,
      instructions: `${INSTRUCTIONS}\n\nTarget language: ${LANGUAGE_NAME[language]}.`,
      input: [{ role: "user", content: source.slice(0, MAX_CHARS) }],
      reasoning: { effort: "low" },
    });
    for await (const ev of stream) {
      if (ev.type === "response.output_text.delta") {
        const delta = (ev as { delta?: unknown }).delta;
        if (typeof delta === "string") text += delta;
      }
    }
  } catch (e) {
    if (e instanceof GatewayError) {
      console.error("translation gateway error", e.code, e.httpStatus, e.ids);
      if (e.httpStatus === 402)
        return { ok: false, error: "Translation is out of AI credits. The Arabic text is still available." };
      if (e.httpStatus === 429)
        return { ok: false, error: "Translation is busy right now. Please try again in a moment." };
    } else {
      console.error("translation failed", e);
    }
    return { ok: false, error: "This page could not be translated. Please try again." };
  }
  text = text.trim();
  if (!text) return { ok: false, error: "This page could not be translated. Please try again." };

  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("passage_translations")
      .upsert({ passage_id: passageId, language, content: text });
    if (error) console.error("translation save failed", error.message);
  } catch (e) {
    console.error("translation save failed", e);
  }
  return { ok: true, content: text, saved: false };
}
