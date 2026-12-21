import { buildTsQuery, findSpan, hasArabic, normalizeAr } from "./arabic";
import { attachBook, fetchBooks, publicDb, runSearch, toRef } from "./library.server";
import { TOPICS } from "./topics";
import type { AnswerLanguage, AskEvent, ResearchAnswer } from "./research-types";

// A small, explicit vocabulary, not semantic retrieval or a generated answer.
const TERMS: [RegExp, string][] = [
  [/worship|ibadah|عبادت/i, "العبادة اسم جامع"],
  [/istiwa|throne|استواء|عرش/i, "الاستواء على العرش"],
  [/faith|iman|ایمان/i, "الإيمان"],
  [/tawassul|توسل/i, "التوسل"],
  [/tawh[i e]*d|توحید/i, "التوحيد"],
  [/travell?ing.*graves|شد الرحال/i, "شد الرحال"],
  [/reason.*revelation/i, "تعارض العقل والنقل"],
  [/repentance|توبہ/i, "التوبة"],
  [/mawlid|میلاد/i, "المولد"],
];

export function libraryTerms(question: string): string | null {
  const normalized = question.trim().toLowerCase();
  const topic = TOPICS.flatMap((t) => t.items).find(
    (item) => item.question.toLowerCase() === normalized || item.label.toLowerCase() === normalized,
  );
  if (topic) return topic.arabic;
  const known = TERMS.find(([pattern]) => pattern.test(question));
  if (known) return known[1];
  // Urdu cannot be treated as an Arabic translation. Accept literal Arabic terms,
  // but ask for Arabic wording for unsupported Urdu questions.
  if (/[پچژگٹڈڑںے]/.test(question)) return null;
  if (!hasArabic(question)) return null;
  const cleaned = question.replace(/ابن\s+تيمية|صلى الله عليه وسلم|ما قول|ماذا قال/g, " ").trim();
  return normalizeAr(cleaned).trim() ? cleaned : null;
}

export async function runLibraryResearch(
  input: { question: string; language: AnswerLanguage },
  emit: (event: AskEvent) => void,
): Promise<void> {
  const terms = libraryTerms(input.question);
  const answer: ResearchAnswer = {
    question: input.question,
    answer:
      "No matching pages were found. Try a short Arabic phrase or a topic such as worship, faith or tawassul.",
    status: "not_found",
    quotations: [],
    rejectedQuotes: 0,
    explanation: "",
    caveats:
      "Library search uses literal terms and a limited topic vocabulary, not AI reasoning. Each question is searched independently. Google answers and new library-page translations use the owner's Google quota, not Lovable AI credits; hosting uses Cloud credits.",
    additional: [],
    language: input.language,
    searched: terms ? [terms] : [],
    mode: "library",
    sourceMatches: [],
  };
  if (!terms) {
    answer.answer =
      "For this question, enter a short Arabic search phrase or choose a suggested topic. Library search does not translate arbitrary questions.";
    emit({ type: "result", answer });
    return;
  }
  emit({ type: "status", stage: "searching", detail: terms });
  try {
    const query = buildTsQuery(terms, "all");
    if (query) {
      const db = publicDb();
      const [rows, books] = await Promise.all([runSearch(db, query, { limit: 6 }), fetchBooks(db)]);
      const map = new Map(books.map((b) => [b.id, b]));
      answer.sourceMatches = rows.map((row) => {
        const page = attachBook(row, map);
        // Cut a continuous source excerpt, without treating a keyword hit as his position.
        const body = page.content.split(/_{3,}/)[0] ?? "";
        const excerpt = body.slice(0, 900).trim();
        const span = findSpan(page.content, excerpt);
        return { ref: toRef(page), arabic: span?.text ?? "" };
      });
      if (rows.length)
        answer.answer =
          "Matching pages are listed below. These are search results, not a verified answer or an attribution of Ibn Taymiyyah's position. Open each source page to read its context.";
    }
    emit({ type: "result", answer });
  } catch (error) {
    console.error("library research failed", error);
    emit({
      type: "error",
      message:
        "The library is temporarily unavailable. This is not an AI-credit error; please try again later.",
    });
  }
}
