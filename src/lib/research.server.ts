import { GatewayError, streamResponse } from "@lovable.dev/ai-gateway";
import { allTokens, buildTsQuery, findSpan, hasArabic } from "./arabic";
import { attachBook, fetchBooks, publicDb, runSearch, toRef } from "./library.server";
import type {
  AnswerLanguage,
  AskEvent,
  EvidenceStatus,
  Passage,
  Quotation,
  ResearchAnswer,
} from "./research-types";

const MODEL = "openai/gpt-6-astra";
const LANGUAGE_NAME: Record<AnswerLanguage, string> = { en: "English", ur: "Urdu", ar: "Arabic" };

export type PriorTurn = { question: string; answer: string };

async function collectJson(stream: AsyncIterable<{ type: string }>): Promise<unknown> {
  let text = "";
  for await (const ev of stream) {
    if (ev.type === "response.output_text.delta") {
      const delta = (ev as { delta?: unknown }).delta;
      if (typeof delta === "string") text += delta;
    }
  }
  return JSON.parse(text);
}

const PLAN_INSTRUCTIONS = `You prepare searches of a full-text database holding the Arabic books of Ibn Taymiyyah (d. 728 AH): Majmu' al-Fatawa, Minhaj al-Sunnah, Dar' Ta'arud al-'Aql wa al-Naql, and others.
Given a user's question (in any language), return 5 to 8 short Arabic search queries likely to appear literally in his writing on that subject.
Rules:
- Each query is 1 to 3 Arabic words in classical Arabic, without vowel marks: the technical terms, names and typical phrases he would use (for example "الاستواء على العرش", "شد الرحال", "التوسل", "الاستغاثة بالميت").
- Vary the queries: synonyms, the name of the group or person discussed, the key Qur'anic or hadith wording he would cite.
- Every word of a multi-word query must appear on the same page, so keep multi-word queries tight; include at least two single-word or two-word queries.
- If the question is a follow-up, use the earlier turns to understand it.
- Do not answer the question.`;

const ANSWER_INSTRUCTIONS = `You are a careful academic research assistant for the writings of Shaykh al-Islam Ibn Taymiyyah (d. 728 AH). You are not a preacher and you do not give your own religious opinions.

You receive a question and numbered PASSAGES. Each passage is one printed page retrieved from a digitized edition of his books. They are the ONLY evidence you may use. Your own memory of his works is not evidence.

Rules that may never be broken:
1. Every quotation must be copied character for character from one passage, as one continuous run of text, with no omissions, no "..." and no rewording. Give its passage_id. A program checks each quotation against the page and deletes any that does not match.
2. Quote only Ibn Taymiyyah's own text. Pages may contain editors' footnotes (usually after a line of underscores, or numbered notes): never quote those. When he is reporting or refuting someone else's words on the page, do not present those words as his view; say whose they are.
3. Never state a volume, page, book title or edition yourself. The system adds the reference from the passage_id.
4. Never invent a hadith, quotation, position or consensus. Do not attribute to him the views of Ibn al-Qayyim or anyone else.
5. Choose "status": "direct" when a passage explicitly addresses the question; "inferred" when the passages only allow a cautious inference (say so plainly and label it an inference); "not_found" when the passages do not address it. With "not_found", give no quotations and say that no direct passage was found in the searched texts.
6. If the question rests on a false or unsupported attribution, say that the retrieved passages do not support it. If passages show differing statements, present them all fairly; do not hide one.
7. Prefer one or two precise quotations (each normally 1 to 5 sentences) over many. A short answer with one authentic quotation is better than a long one.
8. Keep a respectful, objective tone without sectarian or emotional rhetoric.

Fields:
- question: a brief restatement of the user's question.
- answer: a direct, clear answer limited to what the passages establish (2 to 6 sentences).
- quotations: passage_id, arabic_quote (exact copy), translation (accurate, faithful translation of that exact quote).
- explanation: your explanation of how the quotations relate to the question. This is your analysis, not his words; distinguish his explicit statements from inference.
- caveats: limits of the evidence (context, partial coverage, another party being quoted, uncertainty). Empty string if none.
- additional_passage_ids: ids of other retrieved passages relevant enough for further reading (0 to 5).`;

const PLAN_SCHEMA = {
  type: "object",
  properties: { queries: { type: "array", items: { type: "string" } } },
  required: ["queries"],
  additionalProperties: false,
} as const;

const ANSWER_SCHEMA = {
  type: "object",
  properties: {
    question: { type: "string" },
    answer: { type: "string" },
    status: { type: "string", enum: ["direct", "inferred", "not_found"] },
    quotations: {
      type: "array",
      items: {
        type: "object",
        properties: {
          passage_id: { type: "integer" },
          arabic_quote: { type: "string" },
          translation: { type: "string" },
        },
        required: ["passage_id", "arabic_quote", "translation"],
        additionalProperties: false,
      },
    },
    explanation: { type: "string" },
    caveats: { type: "string" },
    additional_passage_ids: { type: "array", items: { type: "integer" } },
  },
  required: [
    "question",
    "answer",
    "status",
    "quotations",
    "explanation",
    "caveats",
    "additional_passage_ids",
  ],
  additionalProperties: false,
} as const;

function historyText(history: PriorTurn[]): string {
  if (history.length === 0) return "";
  return (
    "Earlier turns in this conversation:\n" +
    history
      .slice(-3)
      .map((t) => `User: ${t.question.slice(0, 400)}\nAssistant: ${t.answer.slice(0, 600)}`)
      .join("\n") +
    "\n\n"
  );
}

async function planQueries(question: string, history: PriorTurn[]): Promise<string[]> {
  const stream = await streamResponse({
    model: MODEL,
    instructions: PLAN_INSTRUCTIONS,
    input: [{ role: "user", content: `${historyText(history)}Question: ${question}` }],
    reasoning: { effort: "low" },
    text: {
      format: { type: "json_schema", name: "search_plan", schema: PLAN_SCHEMA, strict: true },
    },
  });
  const parsed = (await collectJson(stream)) as { queries?: unknown };
  const list = Array.isArray(parsed.queries) ? parsed.queries : [];
  return list
    .filter((q): q is string => typeof q === "string" && hasArabic(q))
    .map((q) => q.trim())
    .slice(0, 8);
}

/** Runs every planned query against the stored pages and keeps the best-supported pages. */
export async function retrieve(question: string, queries: string[]): Promise<Passage[]> {
  const db = publicDb();
  const books = new Map((await fetchBooks(db)).map((b) => [b.id, b]));
  type Job = { tsq: string; weight: number; limit: number };
  const jobs: Job[] = [];
  const fallbacks: { key: number; tsq: string }[] = [];
  queries.forEach((q, i) => {
    const all = buildTsQuery(q, "all");
    if (!all) return;
    jobs.push({ tsq: all, weight: 1, limit: 5 });
    if (allTokens(q).length > 1) {
      const phrase = buildTsQuery(q, "phrase");
      if (phrase) jobs.push({ tsq: phrase, weight: 1.5, limit: 4 });
      const any = buildTsQuery(q, "any");
      if (any) fallbacks.push({ key: i, tsq: any });
    }
  });
  if (hasArabic(question)) {
    const any = buildTsQuery(question, "any");
    if (any) jobs.push({ tsq: any, weight: 1, limit: 5 });
  }
  const score = new Map<number, number>();
  const rows = new Map<number, Parameters<typeof attachBook>[0]>();
  const add = (list: Parameters<typeof attachBook>[0][], weight: number) => {
    list.forEach((r, pos) => {
      rows.set(r.id, r);
      score.set(r.id, (score.get(r.id) ?? 0) + weight / (1 + pos * 0.5));
    });
  };
  const results = await Promise.all(
    jobs.map((j) => runSearch(db, j.tsq, { limit: j.limit }).catch(() => [])),
  );
  results.forEach((list, i) => add(list, jobs[i]?.weight ?? 1));
  if (rows.size < 8 && fallbacks.length > 0) {
    const extra = await Promise.all(
      fallbacks.map((f) => runSearch(db, f.tsq, { limit: 4 }).catch(() => [])),
    );
    extra.forEach((list) => add(list, 0.5));
  }
  return [...rows.values()]
    .sort((a, b) => (score.get(b.id) ?? 0) - (score.get(a.id) ?? 0))
    .slice(0, 14)
    .map((r) => attachBook(r, books));
}

type ModelAnswer = {
  question: string;
  answer: string;
  status: EvidenceStatus;
  quotations: { passage_id: number; arabic_quote: string; translation: string }[];
  explanation: string;
  caveats: string;
  additional_passage_ids: number[];
};

/**
 * Keeps only quotations found on their page and replaces the model's wording
 * with the page's own text. Everything else is dropped and counted.
 */
export function verifyAnswer(
  model: ModelAnswer,
  passages: Passage[],
  language: AnswerLanguage,
  searched: string[],
): ResearchAnswer {
  const byId = new Map(passages.map((p) => [p.id, p]));
  const quotations: Quotation[] = [];
  let rejected = 0;
  for (const q of model.quotations) {
    const page = byId.get(q.passage_id);
    const span = page ? findSpan(page.content, q.arabic_quote) : null;
    if (!page || !span) {
      rejected++;
      continue;
    }
    quotations.push({
      ref: toRef(page),
      arabic: span.text,
      translation: q.translation,
      pageText: page.content,
    });
  }
  let status = model.status;
  if (quotations.length === 0 && status === "direct") status = "not_found";
  const quoted = new Set(quotations.map((q) => q.ref.id));
  const additional = [...new Set(model.additional_passage_ids)]
    .filter((id) => !quoted.has(id))
    .map((id) => byId.get(id))
    .filter((p): p is Passage => p !== undefined)
    .slice(0, 5)
    .map(toRef);
  return {
    question: model.question,
    answer: model.answer,
    status,
    quotations,
    rejectedQuotes: rejected,
    explanation: model.explanation,
    caveats: model.caveats,
    additional,
    language,
    searched,
  };
}

async function writeAnswer(
  question: string,
  history: PriorTurn[],
  passages: Passage[],
  language: AnswerLanguage,
): Promise<ModelAnswer> {
  const sources = passages
    .map(
      (p) =>
        `[PASSAGE ${p.id}] ${p.bookTitleAr} (${p.bookTitleEn})${p.section ? ` — ${p.section}` : ""}\n${p.content}`,
    )
    .join("\n\n-----\n\n");
  const stream = await streamResponse({
    model: MODEL,
    instructions: `${ANSWER_INSTRUCTIONS}\n\nWrite question, answer, translation, explanation and caveats in ${LANGUAGE_NAME[language]}. Arabic quotations stay in the original Arabic.`,
    input: [
      {
        role: "user",
        content: `${historyText(history)}Question: ${question}\n\nPASSAGES:\n\n${sources}`,
      },
    ],
    text: {
      format: { type: "json_schema", name: "research_answer", schema: ANSWER_SCHEMA, strict: true },
    },
  });
  return (await collectJson(stream)) as ModelAnswer;
}

function failureMessage(e: unknown): string {
  if (e instanceof GatewayError) {
    console.error("AI gateway error", e.code, e.httpStatus, e.ids);
    if (e.httpStatus === 402)
      return "AI answers are out of credits. Switch Research mode to Library search to find source pages without using AI credits.";
    if (e.httpStatus === 429)
      return "The research assistant is busy right now. Please try again in a moment.";
    return "The research assistant could not complete this request. Your question was not lost; please try again.";
  }
  console.error("research failed", e);
  return "Something went wrong while researching. Please try again.";
}

export async function runResearch(
  input: { question: string; language: AnswerLanguage; history: PriorTurn[] },
  emit: (e: AskEvent) => void,
): Promise<void> {
  try {
    emit({ type: "status", stage: "planning" });
    const queries = await planQueries(input.question, input.history);
    emit({ type: "status", stage: "searching", detail: queries.join(" · ") });
    const passages = await retrieve(input.question, queries);
    if (passages.length === 0) {
      emit({
        type: "result",
        answer: {
          question: input.question,
          answer: "No passage addressing this question was found in the searched texts.",
          status: "not_found",
          quotations: [],
          rejectedQuotes: 0,
          explanation: "",
          caveats: "",
          additional: [],
          language: input.language,
          searched: queries,
        },
      });
      return;
    }
    emit({ type: "status", stage: "reading", detail: String(passages.length) });
    const model = await writeAnswer(input.question, input.history, passages, input.language);
    emit({ type: "status", stage: "verifying" });
    emit({ type: "result", answer: verifyAnswer(model, passages, input.language, queries) });
  } catch (e) {
    emit({ type: "error", message: failureMessage(e) });
  }
}
