import { beforeEach, describe, expect, it, vi } from "vitest";
import { googleJson } from "@/lib/google-ai.server";
import { runResearch } from "@/lib/research.server";
import type { AskEvent, Passage } from "@/lib/research-types";

vi.mock("@/lib/google-ai.server", async (original) => ({
  ...(await original<typeof import("@/lib/google-ai.server")>()),
  googleJson: vi.fn(),
}));
vi.mock("@/lib/library.server", () => ({
  publicDb: vi.fn(),
  fetchBooks: async () => [],
  runSearch: async (_db: unknown, query: string) => (query.includes("ايمان") ? [page] : []),
  attachBook: (row: Passage) => row,
  toRef: (row: Passage) => {
    const { content: _content, ...ref } = row;
    return ref;
  },
}));

const page: Passage = {
  id: 7,
  bookId: "al-wasitiyyah",
  bookTitleAr: "العقيدة الواسطية",
  bookTitleEn: "Al-Wasitiyyah",
  volume: 1,
  page: 57,
  seq: 5,
  section: null,
  editor: null,
  publisher: null,
  edition: null,
  sourceUrl: null,
  content: "الإيمان بما وصف به نفسه في كتابه",
};
const model = {
  question: "q",
  answer: "Unsupported claim",
  status: "not_found",
  quotations: [],
  explanation: "",
  caveats: "Related topic only",
  additional_passage_ids: [7],
};
beforeEach(() => vi.clearAllMocks());

describe("bounded related subject research", () => {
  it("broadens an empty first search once and shows genuine stored related pages", async () => {
    vi.mocked(googleJson)
      .mockResolvedValueOnce({ queries: ["دليل"] })
      .mockResolvedValueOnce({ queries: ["الإيمان"] })
      .mockResolvedValueOnce(model);
    const events: AskEvent[] = [];
    await runResearch({ question: "A question", language: "en", history: [] }, (e) =>
      events.push(e),
    );
    expect(googleJson).toHaveBeenCalledTimes(3);
    expect(events).toContainEqual(
      expect.objectContaining({
        type: "result",
        answer: expect.objectContaining({
          status: "not_found",
          quotations: [],
          sourceMatches: [{ ref: expect.objectContaining({ id: 7 }), arabic: page.content }],
        }),
      }),
    );
  });

  it("does not broaden when verified direct evidence already exists", async () => {
    vi.mocked(googleJson)
      .mockResolvedValueOnce({ queries: ["الإيمان"] })
      .mockResolvedValueOnce({
        ...model,
        status: "direct",
        answer: "A supported answer",
        additional_passage_ids: [],
        quotations: [{ passage_id: 7, arabic_quote: page.content, translation: "Faith" }],
      });
    const events: AskEvent[] = [];
    await runResearch({ question: "A question", language: "en", history: [] }, (e) =>
      events.push(e),
    );
    expect(googleJson).toHaveBeenCalledTimes(2);
    const instructions = vi.mocked(googleJson).mock.calls[1]?.[0] ?? "";
    expect(instructions).toContain("3 to 8 distinct, relevant quotations");
    expect(instructions).toContain("400 to 800 words across answer and explanation");
    expect(instructions).toContain("Never repeat a quotation");
    expect(instructions).toContain("numbered quotation supports each main point");
    expect(instructions).toContain("one authentic quotation is better than many doubtful ones");
    expect(events).toContainEqual(
      expect.objectContaining({
        type: "result",
        answer: expect.objectContaining({ status: "direct" }),
      }),
    );
  });

  it("stops after one broader search when there is still no relevant evidence", async () => {
    vi.mocked(googleJson)
      .mockResolvedValueOnce({ queries: ["دليل"] })
      .mockResolvedValueOnce({ queries: ["نص"] });
    const events: AskEvent[] = [];
    await runResearch({ question: "A question", language: "en", history: [] }, (e) =>
      events.push(e),
    );
    expect(googleJson).toHaveBeenCalledTimes(2);
    expect(events).toContainEqual(
      expect.objectContaining({
        type: "result",
        answer: expect.objectContaining({ status: "not_found", additional: [] }),
      }),
    );
  });
});
