import { beforeEach, describe, expect, it, vi } from "vitest";
import { libraryTerms, runLibraryResearch } from "@/lib/library-research.server";
import { fetchBooks, runSearch } from "@/lib/library.server";
import { streamResponse } from "@lovable.dev/ai-gateway";
import type { AskEvent } from "@/lib/research-types";

vi.mock("@lovable.dev/ai-gateway", () => ({ streamResponse: vi.fn() }));
vi.mock("@/lib/library.server", async (original) => ({
  ...(await original<typeof import("@/lib/library.server")>()),
  publicDb: vi.fn(() => ({})),
  fetchBooks: vi.fn(async () => []),
  runSearch: vi.fn(async () => []),
}));

beforeEach(() => vi.clearAllMocks());

describe("research without AI credits", () => {
  it("searches worship with no model call and labels matches rather than a verified answer", async () => {
    const content = "العبادة اسم جامع لكل ما يحبه الله ويرضاه من الأقوال والأعمال";
    vi.mocked(runSearch).mockResolvedValueOnce([
      { id: 12, book_id: "book", volume: 2, page: 31, seq: 4, section: null, content },
    ]);
    const events: AskEvent[] = [];
    await runLibraryResearch(
      { question: "How does Ibn Taymiyyah define worship ('ibadah)?", language: "en" },
      (e) => events.push(e),
    );
    expect(runSearch).toHaveBeenCalledWith({}, "عباده & اسم & جامع", { limit: 6 });
    expect(streamResponse).not.toHaveBeenCalled();
    const result = events.find((e) => e.type === "result");
    if (!result || result.type !== "result") throw new Error("Missing result");
    expect(result.answer.mode).toBe("library");
    expect(result.answer.status).toBe("not_found");
    expect(result.answer.quotations).toEqual([]);
    expect(result.answer.sourceMatches?.[0]?.arabic).toBe(content);
    expect(result.answer.sourceMatches?.[0]?.ref.page).toBe(31);
  });

  it("asks for Arabic wording for unsupported English without spending AI credits", async () => {
    const events: AskEvent[] = [];
    await runLibraryResearch({ question: "Explain quantum computing", language: "en" }, (e) =>
      events.push(e),
    );
    expect(runSearch).not.toHaveBeenCalled();
    expect(fetchBooks).not.toHaveBeenCalled();
    expect(streamResponse).not.toHaveBeenCalled();
    expect(events).toEqual([
      expect.objectContaining({
        type: "result",
        answer: expect.objectContaining({ sourceMatches: [], mode: "library" }),
      }),
    ]);
  });

  it("supports a literal Arabic phrase and the suggested Urdu faith topic", () => {
    expect(libraryTerms("شد الرحال")).toBe("شد الرحال");
    expect(libraryTerms("ابن تیمیہ نے ایمان کی تعریف کیا بیان کی ہے؟")).toBe("الإيمان");
    expect(libraryTerms("میری نئی بات کا جواب دیں")).toBeNull();
  });

  it("reports database failure without disguising it as no results or a credit failure", async () => {
    vi.mocked(runSearch).mockRejectedValueOnce(new Error("unavailable"));
    const events: AskEvent[] = [];
    await runLibraryResearch({ question: "التوسل", language: "en" }, (e) => events.push(e));
    expect(events.some((e) => e.type === "error")).toBe(true);
    expect(events.some((e) => e.type === "result")).toBe(false);
    expect(streamResponse).not.toHaveBeenCalled();
  });
});
