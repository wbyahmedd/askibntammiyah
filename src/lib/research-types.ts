// Plain data shapes shared by the server pipeline and the pages.

export type BookInfo = {
  id: string;
  titleAr: string;
  titleEn: string;
  subject: string;
  description: string;
  editor: string | null;
  publisher: string | null;
  edition: string | null;
  sourceUrl: string | null;
  volumeCount: number;
  pageCount: number;
};

export type PassageRef = {
  id: number;
  bookId: string;
  bookTitleAr: string;
  bookTitleEn: string;
  volume: number;
  page: number;
  seq: number;
  section: string | null;
  editor: string | null;
  publisher: string | null;
  edition: string | null;
  sourceUrl: string | null;
};

export type Passage = PassageRef & { content: string };

export type Quotation = {
  ref: PassageRef;
  /** The page's own wording, cut from the stored text, never from the model. */
  arabic: string;
  translation: string;
  /** Full page text, for "expand original Arabic". */
  pageText: string;
};

export type EvidenceStatus = "direct" | "inferred" | "not_found";

export type ResearchAnswer = {
  mode?: "library";
  sourceMatches?: { ref: PassageRef; arabic: string }[];
  question: string;
  answer: string;
  status: EvidenceStatus;
  quotations: Quotation[];
  /** Number of quotations the model proposed that were not found on the page and were dropped. */
  rejectedQuotes: number;
  explanation: string;
  caveats: string;
  additional: PassageRef[];
  language: AnswerLanguage;
  searched: string[];
};

export type AnswerLanguage = "en" | "ur" | "ar";

export const UNVERIFIED_NOTICE =
  "An exact quotation from Ibn Taymiyyah supporting this statement could not be verified.";

export type AskEvent =
  | { type: "status"; stage: "planning" | "searching" | "reading" | "verifying"; detail?: string }
  | { type: "result"; answer: ResearchAnswer }
  | { type: "error"; message: string };

export function formatReference(ref: PassageRef): string {
  const parts = [`${ref.bookTitleEn} (${ref.bookTitleAr})`, `vol. ${ref.volume}`, `p. ${ref.page}`];
  if (ref.section) parts.push(`section: ${ref.section}`);
  const ed = [ref.editor ? `ed. ${ref.editor}` : null, ref.publisher, ref.edition]
    .filter(Boolean)
    .join("، ");
  if (ed) parts.push(ed);
  return parts.join(", ");
}
