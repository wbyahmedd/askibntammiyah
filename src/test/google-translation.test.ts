import { beforeEach, describe, expect, it, vi } from "vitest";
import { GoogleResearchError, googleJson } from "@/lib/google-ai.server";
import { translatePassage, translationChunks } from "@/lib/translation.server";

const mocks = vi.hoisted(() => ({
  cached: vi.fn(),
  page: vi.fn(),
  upsert: vi.fn(),
}));
vi.mock("@/lib/google-ai.server", async (original) => ({
  ...(await original<typeof import("@/lib/google-ai.server")>()),
  googleJson: vi.fn(),
}));
vi.mock("@/lib/library.server", () => ({
  publicDb: () => ({
    from: (table: string) => {
      const chain = {
        select: vi.fn(() => chain),
        eq: vi.fn(() => chain),
        maybeSingle: table === "passage_translations" ? mocks.cached : mocks.page,
      };
      return chain;
    },
  }),
}));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { from: () => ({ upsert: mocks.upsert }) },
}));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.cached.mockResolvedValue({ data: null, error: null });
  mocks.page.mockResolvedValue({ data: { content: "النص العربي\n________\nحاشية" }, error: null });
  mocks.upsert.mockResolvedValue({ error: null });
});

describe("Google library translations", () => {
  it.each([
    ["en", "English"],
    ["ur", "Urdu (in Urdu script)"],
    ["hi", "Hindi (in Devanagari script)"],
  ] as const)("translates and saves the full source in %s using Google", async (language, name) => {
    vi.mocked(googleJson).mockResolvedValueOnce({ content: " translated page ", complete: true });
    expect(await translatePassage(7, language)).toEqual({
      ok: true,
      content: "translated page",
      saved: false,
    });
    expect(googleJson).toHaveBeenCalledWith(
      expect.stringContaining(`Target language: ${name}.`),
      "النص العربي\n________\nحاشية",
      expect.objectContaining({ required: ["content", "complete"] }),
    );
    expect(mocks.upsert).toHaveBeenCalledWith({
      passage_id: 7,
      language,
      content: "translated page",
    });
  });

  it("reuses saved translations without calling Google", async () => {
    mocks.cached.mockResolvedValueOnce({ data: { content: "Saved translation" }, error: null });
    expect(await translatePassage(7, "en")).toEqual({
      ok: true,
      content: "Saved translation",
      saved: true,
    });
    expect(googleJson).not.toHaveBeenCalled();
    expect(mocks.page).not.toHaveBeenCalled();
  });

  it.each([
    [429, "usage limit"],
    [403, "service key"],
  ] as const)(
    "reports Google %s without saving or switching providers",
    async (status, message) => {
      vi.mocked(googleJson).mockRejectedValueOnce(new GoogleResearchError(status));
      expect(await translatePassage(7, "ur")).toEqual({
        ok: false,
        error: expect.stringContaining(message),
      });
      expect(googleJson).toHaveBeenCalledOnce();
      expect(mocks.upsert).not.toHaveBeenCalled();
    },
  );

  it.each([{ content: " " }, { content: 42 }, null])(
    "does not save invalid output %j",
    async (output) => {
      vi.mocked(googleJson).mockResolvedValueOnce(output);
      expect(await translatePassage(7, "hi")).toMatchObject({ ok: false });
      expect(mocks.upsert).not.toHaveBeenCalled();
    },
  );

  it("translates every part of a long page and saves only the complete result", async () => {
    const source = "نص عربي\n".repeat(2200);
    mocks.page.mockResolvedValueOnce({ data: { content: source }, error: null });
    vi.mocked(googleJson)
      .mockResolvedValueOnce({ content: "Part one", complete: true })
      .mockResolvedValueOnce({ content: "Part two", complete: true });
    expect(await translatePassage(7, "en")).toMatchObject({
      ok: true,
      content: "Part one\n\nPart two",
    });
    expect(
      vi
        .mocked(googleJson)
        .mock.calls.map((call) => call[1])
        .join(""),
    ).toBe(source.trim());
    expect(googleJson).toHaveBeenCalledTimes(2);
    expect(mocks.upsert).toHaveBeenCalledOnce();
  });

  it("never saves a partial translation if a later part fails", async () => {
    mocks.page.mockResolvedValueOnce({ data: { content: "ا".repeat(14001) }, error: null });
    vi.mocked(googleJson)
      .mockResolvedValueOnce({ content: "First part", complete: true })
      .mockRejectedValueOnce(new GoogleResearchError(429));
    expect(await translatePassage(7, "en")).toMatchObject({ ok: false });
    expect(mocks.upsert).not.toHaveBeenCalled();
  });

  it("rejects output that Google labels incomplete", async () => {
    vi.mocked(googleJson).mockResolvedValueOnce({ content: "Partial", complete: false });
    expect(await translatePassage(7, "ur")).toMatchObject({ ok: false });
    expect(mocks.upsert).not.toHaveBeenCalled();
  });

  it("preserves all source characters when splitting", () => {
    const source = "سطر من الكتاب\n".repeat(3000);
    const chunks = translationChunks(source);
    expect(chunks.join("")).toBe(source);
    expect(chunks.every((chunk) => chunk.length <= 14000)).toBe(true);
  });
});
