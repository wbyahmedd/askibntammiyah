// Arabic text normalization shared by search, quotation checks and tests.
// normalizeAr mirrors the database function public.normalize_ar exactly: change both together.

const DIACRITICS = /[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
const LETTER_MAP: Record<string, string> = {
  آ: "ا",
  أ: "ا",
  إ: "ا",
  ٱ: "ا",
  ى: "ي",
  ة: "ه",
  ؤ: "و",
  ئ: "ي",
  ی: "ي",
  ک: "ك",
  ہ: "ه",
};
const MAPPED = /[آأإٱىةؤئیکہ]/g;
const ARABIC_LETTER = /[\u0621-\u064A]/;

export function foldAr(text: string): string {
  return text.replace(DIACRITICS, "").replace(MAPPED, (c) => LETTER_MAP[c] ?? c);
}

export function normalizeAr(text: string): string {
  return foldAr(text)
    .replace(/[^\u0621-\u064A0-9]+/g, " ")
    .replace(/(^|\s)(وال|بال|كال|فال|ال|لل)(?=\S{3})/g, "$1");
}

export function allTokens(text: string): string[] {
  return normalizeAr(text)
    .split(" ")
    .filter((t) => t.length > 0);
}

export function searchTokens(text: string): string[] {
  return allTokens(text).filter((t) => t.length >= 2);
}

export function hasArabic(text: string): boolean {
  return ARABIC_LETTER.test(text);
}

export type SearchMode = "phrase" | "all" | "any";

/** Builds a safe tsquery string: tokens hold only Arabic letters and digits. */
export function buildTsQuery(text: string, mode: SearchMode): string | null {
  if (mode === "phrase") {
    const tokens = allTokens(text).slice(0, 60);
    if (tokens.length === 0) return null;
    return tokens.join(" <-> ");
  }
  const tokens = [...new Set(searchTokens(text))].slice(0, 24);
  if (tokens.length === 0) return null;
  return tokens.join(mode === "all" ? " & " : " | ");
}

type Folded = { text: string; index: number[] };

/** Letter-only folding that remembers where each kept character came from. */
function foldWithIndex(text: string): Folded {
  let out = "";
  const index: number[] = [];
  let lastSpace = true;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i] ?? "";
    if (/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/.test(ch)) continue;
    const mapped = LETTER_MAP[ch] ?? ch;
    if (ARABIC_LETTER.test(mapped)) {
      out += mapped;
      index.push(i);
      lastSpace = false;
    } else if (!lastSpace) {
      out += " ";
      index.push(i);
      lastSpace = true;
    }
  }
  return { text: out, index };
}

export type Span = { start: number; end: number; text: string };

/**
 * Finds a quotation inside a page, ignoring vowel marks, punctuation, footnote
 * numbers and alif/ya/ta-marbuta spelling variants, but not word changes.
 * Returns the page's own wording for that span, or null when it is not there.
 */
export function findSpan(content: string, quote: string): Span | null {
  const needle = foldWithIndex(quote).text.trim();
  if (needle.replace(/ /g, "").length < 8) return null;
  const hay = foldWithIndex(content);
  const at = hay.text.indexOf(needle);
  if (at < 0) return null;
  const start = hay.index[at];
  const last = hay.index[at + needle.length - 1];
  if (start === undefined || last === undefined) return null;
  let end = last + 1;
  // Keep trailing vowel marks that belong to the last letter.
  while (end < content.length && /[\u064B-\u065F\u0670]/.test(content[end] ?? "")) end++;
  return { start, end, text: content.slice(start, end) };
}

export type Snippet = { text: string; marks: [number, number][] };

/** Cuts a window around the first matching word and marks every matching word in it. */
export function makeSnippet(content: string, query: string, radius = 260): Snippet {
  const wanted = new Set(allTokens(query));
  const words: { start: number; end: number; hit: boolean }[] = [];
  const re = /[\u0621-\u065F\u0670\u0671\u06CC\u06A9\u06C1]+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(content)) !== null) {
    const norm = normalizeAr(m[0]).trim();
    words.push({ start: m.index, end: m.index + m[0].length, hit: wanted.has(norm) });
  }
  const first = words.find((w) => w.hit);
  const center = first ? first.start : 0;
  let from = Math.max(0, center - radius);
  let to = Math.min(content.length, center + radius * 2);
  while (from > 0 && !/\s/.test(content[from - 1] ?? " ")) from--;
  while (to < content.length && !/\s/.test(content[to] ?? " ")) to++;
  const marks: [number, number][] = words
    .filter((w) => w.hit && w.start >= from && w.end <= to)
    .map((w) => [w.start - from, w.end - from]);
  return {
    text: (from > 0 ? "… " : "") + content.slice(from, to) + (to < content.length ? " …" : ""),
    marks: marks.map(([a, b]) => [a + (from > 0 ? 2 : 0), b + (from > 0 ? 2 : 0)]),
  };
}

/** Share of the quotation's words found, in order, inside the page (0 to 1). */
export function orderedCoverage(quote: string, content: string): number {
  const a = allTokens(quote).slice(0, 120);
  const b = allTokens(content);
  if (a.length === 0 || b.length === 0) return 0;
  let prev = new Array<number>(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i++) {
    const cur = new Array<number>(b.length + 1).fill(0);
    for (let j = 1; j <= b.length; j++) {
      cur[j] =
        a[i - 1] === b[j - 1]
          ? (prev[j - 1] ?? 0) + 1
          : Math.max(prev[j] ?? 0, cur[j - 1] ?? 0);
    }
    prev = cur;
  }
  return (prev[b.length] ?? 0) / a.length;
}
