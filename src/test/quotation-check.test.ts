import { describe, expect, it } from "vitest";
import { buildTsQuery, findSpan, normalizeAr, orderedCoverage } from "@/lib/arabic";
import { verifyAnswer } from "@/lib/research.server";
import type { Passage } from "@/lib/research-types";

const page: Passage = {
  id: 7,
  bookId: "al-wasitiyyah",
  bookTitleAr: "العقيدة الواسطية",
  bookTitleEn: "Al-'Aqidah al-Wasitiyyah",
  volume: 1,
  page: 57,
  seq: 5,
  section: null,
  editor: null,
  publisher: null,
  edition: null,
  sourceUrl: null,
  content:
    "وَمِنَ الإِيمَانِ بِاللهِ: الإِيمَانُ بِمَا وَصَفَ بِهِ نَفْسَهُ فِي كِتِابِهِ (1) ، وَبِمَا وَصَفَهُ بِهِ رَسُولُهُ؛ مِنْ غَيْرِ تَحْرِيفٍ وَلاَ تَعْطِيلٍ",
};

const model = (quote: string) => ({
  question: "q",
  answer: "a",
  status: "direct" as const,
  quotations: [{ passage_id: 7, arabic_quote: quote, translation: "t" }],
  explanation: "",
  caveats: "",
  additional_passage_ids: [],
});

describe("quotation check", () => {
  it("preserves multiple verified quotations and detailed analysis without changing stored wording", () => {
    const m = model("الإيمان بما وصف به نفسه في كتابه");
    m.quotations.push({
      passage_id: 7,
      arabic_quote: "من غير تحريف ولا تعطيل",
      translation: "Without distortion or negation",
    });
    m.answer = "A direct conclusion.\n\nA detailed supporting discussion.";
    m.explanation = "1. First quotation explained.\n\n2. Second quotation explained.";
    const res = verifyAnswer(m, [page], "en", []);
    expect(res.status).toBe("direct");
    expect(res.quotations).toHaveLength(2);
    expect(res.answer).toBe(m.answer);
    expect(res.explanation).toBe(m.explanation);
    for (const q of res.quotations) expect(page.content).toContain(q.arabic);
  });
  it("accepts a quotation that is on the page and shows the page's own wording", () => {
    const res = verifyAnswer(
      model("الإيمان بما وصف به نفسه في كتابه، وبما وصفه به رسوله"),
      [page],
      "en",
      [],
    );
    expect(res.quotations).toHaveLength(1);
    expect(res.rejectedQuotes).toBe(0);
    expect(page.content).toContain(res.quotations[0]?.arabic ?? "missing");
    expect(res.quotations[0]?.arabic).toContain("نَفْسَهُ");
  });

  it("drops a reworded quotation and no longer calls the answer direct", () => {
    const res = verifyAnswer(model("الإيمان بما وصف الله به ذاته في القرآن"), [page], "en", []);
    expect(res.quotations).toHaveLength(0);
    expect(res.rejectedQuotes).toBe(1);
    expect(res.status).toBe("not_found");
  });

  it("drops a quotation attributed to a page that was never retrieved", () => {
    const m = model("الإيمان بما وصف به نفسه في كتابه");
    m.quotations[0] = {
      passage_id: 999,
      arabic_quote: m.quotations[0]!.arabic_quote,
      translation: "t",
    };
    expect(verifyAnswer(m, [page], "en", []).quotations).toHaveLength(0);
  });

  it("withholds unsupported prose when the quotation fails verification", () => {
    const res = verifyAnswer(model("هذا الكلام غير موجود"), [page], "en", []);
    expect(res.answer).toBe(
      "An exact quotation from Ibn Taymiyyah supporting this statement could not be verified.",
    );
    expect(res.explanation).toBe("");
  });

  it("rejects editorial text after a footnote separator", () => {
    const source = { ...page, content: `${page.content}\n________\nهذا كلام المحقق وليس المؤلف` };
    const res = verifyAnswer(model("هذا كلام المحقق وليس المؤلف"), [source], "en", []);
    expect(res.quotations).toHaveLength(0);
    expect(res.rejectedQuotes).toBe(1);
    expect(res.status).toBe("not_found");
  });

  it("withholds the whole answer if only some of its proposed evidence is valid", () => {
    const m = model("الإيمان بما وصف به نفسه في كتابه");
    m.quotations.push({ passage_id: 7, arabic_quote: "هذا كلام مختلق", translation: "invented" });
    const res = verifyAnswer(m, [page], "en", []);
    expect(res.status).toBe("not_found");
    expect(res.quotations).toHaveLength(0);
    expect(res.answer).not.toBe(m.answer);
  });

  it("requires checked evidence for an inferred answer too", () => {
    const res = verifyAnswer(
      { ...model("missing"), status: "inferred", quotations: [] },
      [page],
      "en",
      [],
    );
    expect(res.status).toBe("not_found");
    expect(res.answer).not.toBe("a");
  });

  it("shows selected related pages as reading, not supporting evidence", () => {
    const m = {
      ...model("missing"),
      status: "not_found" as const,
      quotations: [],
      additional_passage_ids: [7, 999],
    };
    const res = verifyAnswer(m, [page], "en", []);
    expect(res.status).toBe("not_found");
    expect(res.quotations).toHaveLength(0);
    expect(res.sourceMatches).toEqual([
      { ref: expect.objectContaining({ id: 7 }), arabic: page.content },
    ]);
    expect(res.answer).not.toBe(m.answer);
  });

  it("does not invent related reading when Google selects none", () => {
    const res = verifyAnswer(
      { ...model("missing"), status: "not_found", quotations: [] },
      [page],
      "en",
      [],
    );
    expect(res.sourceMatches).toBeUndefined();
  });
});

describe("arabic search helpers", () => {
  it("ignores vowel marks, hamza forms and the definite article", () => {
    expect(normalizeAr("الإِيمَانُ بِالْقَدَرِ")).toBe("ايمان قدر");
    expect(normalizeAr("والصلاة")).toBe("صلاه");
  });
  it("builds phrase, all-words and any-word queries", () => {
    expect(buildTsQuery("شد الرحال", "phrase")).toBe("شد <-> رحال");
    expect(buildTsQuery("شد الرحال", "all")).toBe("شد & رحال");
    expect(buildTsQuery("!!", "any")).toBeNull();
  });
  it("findSpan returns null for text that is not on the page", () => {
    expect(findSpan(page.content, "هذا الكلام غير موجود في الصفحة")).toBeNull();
  });
  it("measures how much of a quotation appears in order", () => {
    expect(orderedCoverage("من غير تحريف ولا تعطيل", page.content)).toBe(1);
    expect(orderedCoverage("كلام آخر مختلف تماما", page.content)).toBe(0);
  });
});
